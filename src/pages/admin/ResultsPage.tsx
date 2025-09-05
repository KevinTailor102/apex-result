import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus, Upload, FileSpreadsheet, Calculator, Search, Trash } from 'lucide-react';
import * as XLSX from 'xlsx';

interface Result {
  id: string;
  student_id: string;
  course_id: string;
  marks: number;
  max_marks: number;
  grade: string;
  exam_type: string;
  exam_date: string;
  students: { full_name: string; student_id: string };
  courses: { course_name: string; course_code: string; credits: number };
}

interface Student {
  id: string;
  student_id: string;
  full_name: string;
}

interface Course {
  id: string;
  course_code: string;
  course_name: string;
  credits: number;
}

export default function ResultsPage() {
  const { userRole } = useAuth();
  const { toast } = useToast();
  const [results, setResults] = useState<Result[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isExcelDialogOpen, setIsExcelDialogOpen] = useState(false);
  const [isMultiDialogOpen, setIsMultiDialogOpen] = useState(false);
  const [multiStudentId, setMultiStudentId] = useState<string>('');
  const [rows, setRows] = useState<Array<{ course_id: string; marks: string; max_marks: string; exam_type: string; exam_date: string }>>([
    { course_id: '', marks: '', max_marks: '100', exam_type: 'final', exam_date: '' }
  ]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [resultsRes, studentsRes, coursesRes] = await Promise.all([
        supabase.from('results').select(`
          *,
          students(full_name, student_id),
          courses(course_name, course_code, credits)
        `).order('created_at', { ascending: false }),
        supabase.from('students').select('id, student_id, full_name'),
        supabase.from('courses').select('id, course_code, course_name, credits')
      ]);

      if (resultsRes.error) throw resultsRes.error;
      if (studentsRes.error) throw studentsRes.error;
      if (coursesRes.error) throw coursesRes.error;

      setResults(resultsRes.data || []);
      setStudents(studentsRes.data || []);
      setCourses(coursesRes.data || []);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateGrade = (marks: number, maxMarks: number) => {
    const percentage = (marks / maxMarks) * 100;
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B+';
    if (percentage >= 60) return 'B';
    if (percentage >= 50) return 'C+';
    if (percentage >= 40) return 'C';
    return 'F';
  };

  const handleManualSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const marks = parseFloat(formData.get('marks') as string);
    const maxMarks = parseFloat(formData.get('max_marks') as string);
    
    const resultData = {
      student_id: formData.get('student_id') as string,
      course_id: formData.get('course_id') as string,
      marks,
      max_marks: maxMarks,
      grade: calculateGrade(marks, maxMarks),
      exam_type: formData.get('exam_type') as string,
      exam_date: formData.get('exam_date') as string,
    };

    try {
      const { error } = await supabase.from('results').insert([resultData]);
      if (error) throw error;
      
      toast({ title: "Success", description: "Result added successfully" });
      setIsDialogOpen(false);
      fetchData();
      (e.target as HTMLFormElement).reset();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add result",
        variant: "destructive",
      });
    }
  };

  const handleExcelUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const file = formData.get('excel_file') as File;
    
    if (!file) {
      toast({
        title: "Error",
        description: "Please select an Excel file",
        variant: "destructive",
      });
      return;
    }

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      const resultsToInsert = jsonData.map((row: any) => {
        const marks = parseFloat(row.marks || row.Marks || 0);
        const maxMarks = parseFloat(row.max_marks || row['Max Marks'] || 100);
        
        return {
          student_id: students.find(s => s.student_id === row.student_id || s.student_id === row['Student ID'])?.id,
          course_id: courses.find(c => c.course_code === row.course_code || c.course_code === row['Course Code'])?.id,
          marks,
          max_marks: maxMarks,
          grade: calculateGrade(marks, maxMarks),
          exam_type: row.exam_type || row['Exam Type'] || 'final',
          exam_date: row.exam_date || row['Exam Date'] || new Date().toISOString().split('T')[0],
        };
      }).filter(result => result.student_id && result.course_id);

      if (resultsToInsert.length === 0) {
        toast({
          title: "Error",
          description: "No valid results found in Excel file",
          variant: "destructive",
        });
        return;
      }

      const { error } = await supabase.from('results').insert(resultsToInsert);
      if (error) throw error;

      toast({ 
        title: "Success", 
        description: `${resultsToInsert.length} results uploaded successfully` 
      });
      setIsExcelDialogOpen(false);
      fetchData();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to process Excel file",
        variant: "destructive",
      });
    }
  };

  const addRow = () => setRows((prev) => [...prev, { course_id: '', marks: '', max_marks: '100', exam_type: 'final', exam_date: '' }]);
  const removeRow = (idx: number) => setRows((prev) => prev.filter((_, i) => i !== idx));
  const updateRow = (idx: number, patch: Partial<{ course_id: string; marks: string; max_marks: string; exam_type: string; exam_date: string }>) =>
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  const handleMultiSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!multiStudentId) {
      toast({ title: "Error", description: "Please select a student", variant: "destructive" });
      return;
    }
    const payload = rows
      .filter((r) => r.course_id && r.marks && r.max_marks && r.exam_date)
      .map((r) => {
        const marks = parseFloat(r.marks);
        const maxMarks = parseFloat(r.max_marks);
        return {
          student_id: multiStudentId,
          course_id: r.course_id,
          marks,
          max_marks: maxMarks,
          grade: calculateGrade(marks, maxMarks),
          exam_type: r.exam_type,
          exam_date: r.exam_date,
        };
      });

    if (payload.length === 0) {
      toast({ title: "Error", description: "Please add at least one valid row", variant: "destructive" });
      return;
    }

    try {
      const { error } = await supabase.from('results').insert(payload);
      if (error) throw error;

      toast({ title: "Success", description: `${payload.length} results added` });
      setIsMultiDialogOpen(false);
      setRows([{ course_id: '', marks: '', max_marks: '100', exam_type: 'final', exam_date: '' }]);
      setMultiStudentId('');
      fetchData();
    } catch (error) {
      toast({ title: "Error", description: "Failed to add results", variant: "destructive" });
    }
  };

  const filteredResults = results.filter(result =>
    result.students?.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    result.students?.student_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    result.courses?.course_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (userRole !== 'teacher') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">Access denied. Teachers only.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Results Management</h1>
            <p className="text-muted-foreground">Add and manage student results</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={isExcelDialogOpen} onOpenChange={setIsExcelDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Upload Excel
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Upload Results from Excel</DialogTitle>
                  <DialogDescription>
                    Upload an Excel file with columns: student_id, course_code, marks, max_marks, exam_type, exam_date
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleExcelUpload} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="excel_file">Excel File</Label>
                    <Input
                      id="excel_file"
                      name="excel_file"
                      type="file"
                      accept=".xlsx,.xls"
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full">
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Results
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
            
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Result
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Result</DialogTitle>
                  <DialogDescription>
                    Enter result details manually
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleManualSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="student_id">Student</Label>
                      <Select name="student_id" required>
                        <SelectTrigger>
                          <SelectValue placeholder="Select student" />
                        </SelectTrigger>
                        <SelectContent>
                          {students.map((student) => (
                            <SelectItem key={student.id} value={student.id}>
                              {student.student_id} - {student.full_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="course_id">Course</Label>
                      <Select name="course_id" required>
                        <SelectTrigger>
                          <SelectValue placeholder="Select course" />
                        </SelectTrigger>
                        <SelectContent>
                          {courses.map((course) => (
                            <SelectItem key={course.id} value={course.id}>
                              {course.course_code} - {course.course_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="marks">Marks Obtained</Label>
                      <Input
                        id="marks"
                        name="marks"
                        type="number"
                        min="0"
                        step="0.01"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="max_marks">Maximum Marks</Label>
                      <Input
                        id="max_marks"
                        name="max_marks"
                        type="number"
                        min="1"
                        step="0.01"
                        defaultValue="100"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="exam_type">Exam Type</Label>
                      <Select name="exam_type" defaultValue="final">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="midterm">Midterm</SelectItem>
                          <SelectItem value="final">Final</SelectItem>
                          <SelectItem value="quiz">Quiz</SelectItem>
                          <SelectItem value="assignment">Assignment</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="exam_date">Exam Date</Label>
                      <Input
                        id="exam_date"
                        name="exam_date"
                        type="date"
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full">
                    <Calculator className="h-4 w-4 mr-2" />
                    Add Result
                  </Button>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog open={isMultiDialogOpen} onOpenChange={setIsMultiDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="secondary">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Multiple
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Multiple Results</DialogTitle>
                  <DialogDescription>Enter multiple subjects for one student</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleMultiSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="multi_student">Student</Label>
                    <Select value={multiStudentId} onValueChange={setMultiStudentId} required>
                      <SelectTrigger>
                        <SelectValue placeholder="Select student" />
                      </SelectTrigger>
                      <SelectContent>
                        {students.map((student) => (
                          <SelectItem key={student.id} value={student.id}>
                            {student.student_id} - {student.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-3">
                    {rows.map((row, idx) => (
                      <div key={idx} className="grid grid-cols-7 gap-2 items-end">
                        <div className="col-span-2 space-y-2">
                          <Label>Course</Label>
                          <Select value={row.course_id} onValueChange={(v) => updateRow(idx, { course_id: v })} required>
                            <SelectTrigger>
                              <SelectValue placeholder="Select course" />
                            </SelectTrigger>
                            <SelectContent>
                              {courses.map((course) => (
                                <SelectItem key={course.id} value={course.id}>
                                  {course.course_code} - {course.course_name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Marks</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.marks}
                            onChange={(e) => updateRow(idx, { marks: e.target.value })}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Max</Label>
                          <Input
                            type="number"
                            min="1"
                            step="0.01"
                            value={row.max_marks}
                            onChange={(e) => updateRow(idx, { max_marks: e.target.value })}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Type</Label>
                          <Select value={row.exam_type} onValueChange={(v) => updateRow(idx, { exam_type: v })}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="midterm">Midterm</SelectItem>
                              <SelectItem value="final">Final</SelectItem>
                              <SelectItem value="quiz">Quiz</SelectItem>
                              <SelectItem value="assignment">Assignment</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Date</Label>
                          <Input
                            type="date"
                            value={row.exam_date}
                            onChange={(e) => updateRow(idx, { exam_date: e.target.value })}
                            required
                          />
                        </div>
                        <div className="flex items-end">
                          <Button type="button" variant="outline" onClick={() => removeRow(idx)}>
                            <Trash className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-between">
                    <Button type="button" variant="outline" onClick={addRow}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Row
                    </Button>
                    <Button type="submit">
                      <Calculator className="h-4 w-4 mr-2" />
                      Save Results
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Results</CardTitle>
                <CardDescription>Total results: {results.length}</CardDescription>
              </div>
              <div className="relative w-72">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search results..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-muted-foreground">Loading results...</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Exam Type</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredResults.map((result) => (
                    <TableRow key={result.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{result.students?.full_name}</div>
                          <div className="text-sm text-muted-foreground">{result.students?.student_id}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{result.courses?.course_name}</div>
                          <div className="text-sm text-muted-foreground">{result.courses?.course_code}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {result.marks}/{result.max_marks}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={result.grade === 'F' ? 'destructive' : 'default'}>
                          {result.grade}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{result.exam_type}</Badge>
                      </TableCell>
                      <TableCell>
                        {result.exam_date ? new Date(result.exam_date).toLocaleDateString() : 'N/A'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {!loading && filteredResults.length === 0 && (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No results found</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}