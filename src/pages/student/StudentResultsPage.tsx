import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GraduationCap, Search, BarChart3, FileText, LogOut } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface StudentResult {
  course_code: string;
  course_name: string;
  credits: number;
  marks: number;
  max_marks: number;
  grade: string;
  exam_type: string;
  exam_date: string;
}

interface StudentAnalysis {
  totalCredits: number;
  spi: number;
  cpi: number;
  cgpa: number;
  totalSubjects: number;
  passedSubjects: number;
  failedSubjects: number;
  passRate: number;
}

export default function StudentResultsPage() {
  const { toast } = useToast();
  const { user, signOut } = useAuth();
  const [enrollmentNumber, setEnrollmentNumber] = useState('');
  const [results, setResults] = useState<StudentResult[]>([]);
  const [analysis, setAnalysis] = useState<StudentAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'results' | 'analysis'>('results');

  const handleSignOut = async () => {
    await signOut();
  };

  const searchResults = async () => {
    if (!enrollmentNumber.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter an enrollment number',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      // First, find the student by enrollment number
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('id, full_name')
        .eq('student_id', enrollmentNumber.trim())
        .single();

      if (studentError || !student) {
        toast({
          title: 'Student Not Found',
          description: 'No student found with this enrollment number',
          variant: 'destructive',
        });
        setResults([]);
        setAnalysis(null);
        return;
      }

      // Fetch results for this student
      const { data: resultsData, error: resultsError } = await supabase
        .from('results')
        .select(`
          marks,
          max_marks,
          grade,
          exam_type,
          exam_date,
          courses (
            course_code,
            course_name,
            credits
          )
        `)
        .eq('student_id', student.id);

      if (resultsError) {
        toast({
          title: 'Error',
          description: 'Failed to fetch results',
          variant: 'destructive',
        });
        return;
      }

      // Transform the data
      const transformedResults: StudentResult[] = resultsData?.map(result => ({
        course_code: result.courses?.course_code || '',
        course_name: result.courses?.course_name || '',
        credits: result.courses?.credits || 0,
        marks: result.marks,
        max_marks: result.max_marks || 100,
        grade: result.grade || '',
        exam_type: result.exam_type || '',
        exam_date: result.exam_date || '',
      })) || [];

      setResults(transformedResults);
      calculateAnalysis(transformedResults);

      toast({
        title: 'Success',
        description: `Found ${transformedResults.length} results for ${student.full_name}`,
      });

    } catch (error) {
      console.error('Error fetching results:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch results',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateAnalysis = (resultsData: StudentResult[]) => {
    if (resultsData.length === 0) {
      setAnalysis(null);
      return;
    }

    const totalCredits = resultsData.reduce((sum, result) => sum + result.credits, 0);
    const totalSubjects = resultsData.length;
    const passedSubjects = resultsData.filter(result => result.grade !== 'F').length;
    const failedSubjects = totalSubjects - passedSubjects;
    const passRate = totalSubjects > 0 ? (passedSubjects / totalSubjects) * 100 : 0;

    // Calculate grade points
    const getGradePoint = (grade: string): number => {
      const gradeMap: { [key: string]: number } = {
        'A+': 10, 'A': 9, 'B+': 8, 'B': 7, 'C+': 6, 'C': 5, 'D': 4, 'F': 0
      };
      return gradeMap[grade] || 0;
    };

    // Calculate SPI (current semester)
    let totalGradePoints = 0;
    resultsData.forEach(result => {
      totalGradePoints += getGradePoint(result.grade) * result.credits;
    });

    const spi = totalCredits > 0 ? totalGradePoints / totalCredits : 0;
    
    // For now, CPI and CGPA are same as SPI (would need semester-wise data for accurate calculation)
    const cpi = spi;
    const cgpa = spi;

    setAnalysis({
      totalCredits,
      spi: Math.round(spi * 100) / 100,
      cpi: Math.round(cpi * 100) / 100,
      cgpa: Math.round(cgpa * 100) / 100,
      totalSubjects,
      passedSubjects,
      failedSubjects,
      passRate: Math.round(passRate * 100) / 100,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <GraduationCap className="h-8 w-8 text-primary mr-3" />
              <h1 className="text-xl font-semibold text-foreground">
                Student Portal
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-muted-foreground">
                Welcome, {user?.email}
              </span>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground mb-2">
            My Academic Results
          </h2>
          <p className="text-muted-foreground">
            View your academic results and performance analysis
          </p>
        </div>

        {/* Search Section */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Search Results
            </CardTitle>
            <CardDescription>
              Enter your enrollment number to view your academic results
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4 items-end">
              <div className="flex-1">
                <Label htmlFor="enrollment">Enrollment Number</Label>
                <Input
                  id="enrollment"
                  value={enrollmentNumber}
                  onChange={(e) => setEnrollmentNumber(e.target.value)}
                  placeholder="Enter your enrollment number"
                  onKeyPress={(e) => e.key === 'Enter' && searchResults()}
                />
              </div>
              <Button onClick={searchResults} disabled={loading}>
                {loading ? 'Searching...' : 'Search'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tab Navigation */}
        {results.length > 0 && (
          <div className="mb-6">
            <div className="border-b border-border">
              <nav className="-mb-px flex space-x-8">
                <button
                  onClick={() => setActiveTab('results')}
                  className={`py-2 px-1 border-b-2 font-medium text-sm ${
                    activeTab === 'results'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground'
                  }`}
                >
                  <FileText className="h-4 w-4 mr-2 inline" />
                  Results
                </button>
                <button
                  onClick={() => setActiveTab('analysis')}
                  className={`py-2 px-1 border-b-2 font-medium text-sm ${
                    activeTab === 'analysis'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:border-muted-foreground'
                  }`}
                >
                  <BarChart3 className="h-4 w-4 mr-2 inline" />
                  Analysis
                </button>
              </nav>
            </div>
          </div>
        )}

        {/* Results Tab */}
        {activeTab === 'results' && results.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Academic Results</CardTitle>
              <CardDescription>
                Your subject-wise performance and grades
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course Code</TableHead>
                    <TableHead>Course Name</TableHead>
                    <TableHead className="text-center">Credits</TableHead>
                    <TableHead className="text-center">Marks</TableHead>
                    <TableHead className="text-center">Grade</TableHead>
                    <TableHead className="text-center">Exam Type</TableHead>
                    <TableHead className="text-center">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((result, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{result.course_code}</TableCell>
                      <TableCell>{result.course_name}</TableCell>
                      <TableCell className="text-center">{result.credits}</TableCell>
                      <TableCell className="text-center">
                        {result.marks}/{result.max_marks}
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`font-medium ${
                          result.grade === 'F' ? 'text-destructive' : 'text-green-600'
                        }`}>
                          {result.grade}
                        </span>
                      </TableCell>
                      <TableCell className="text-center capitalize">{result.exam_type}</TableCell>
                      <TableCell className="text-center">
                        {result.exam_date ? new Date(result.exam_date).toLocaleDateString() : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Analysis Tab */}
        {activeTab === 'analysis' && analysis && (
          <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">SPI</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{analysis.spi}</div>
                  <p className="text-xs text-muted-foreground">Semester Performance Index</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">CPI</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{analysis.cpi}</div>
                  <p className="text-xs text-muted-foreground">Cumulative Performance Index</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">CGPA</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{analysis.cgpa}</div>
                  <p className="text-xs text-muted-foreground">Cumulative Grade Point Average</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{analysis.totalCredits}</div>
                  <p className="text-xs text-muted-foreground">Credits earned</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Total Subjects</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{analysis.totalSubjects}</div>
                  <p className="text-xs text-muted-foreground">Subjects taken</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Passed</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">{analysis.passedSubjects}</div>
                  <p className="text-xs text-muted-foreground">Subjects passed</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Failed</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">{analysis.failedSubjects}</div>
                  <p className="text-xs text-muted-foreground">Subjects failed</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{analysis.passRate}%</div>
                  <p className="text-xs text-muted-foreground">Overall pass rate</p>
                </CardContent>
              </Card>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Grade Distribution Pie Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Grade Distribution</CardTitle>
                  <CardDescription>Visual breakdown of your grades</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={(() => {
                          const gradeCount: { [key: string]: number } = {};
                          results.forEach(r => {
                            gradeCount[r.grade] = (gradeCount[r.grade] || 0) + 1;
                          });
                          return Object.entries(gradeCount).map(([grade, count]) => ({
                            name: grade,
                            value: count,
                          }));
                        })()}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {(() => {
                          const COLORS = ['#22c55e', '#10b981', '#84cc16', '#eab308', '#f97316', '#ef4444'];
                          const gradeCount: { [key: string]: number } = {};
                          results.forEach(r => {
                            gradeCount[r.grade] = (gradeCount[r.grade] || 0) + 1;
                          });
                          return Object.keys(gradeCount).map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ));
                        })()}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Pass/Fail Status */}
              <Card>
                <CardHeader>
                  <CardTitle>Performance Overview</CardTitle>
                  <CardDescription>Pass vs Fail subjects</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Passed', value: analysis.passedSubjects },
                          { name: 'Failed', value: analysis.failedSubjects },
                        ]}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        <Cell fill="#22c55e" />
                        <Cell fill="#ef4444" />
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Marks Distribution Bar Chart */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Subject-wise Marks</CardTitle>
                  <CardDescription>Comparison of marks across all subjects</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={results.map(r => ({
                      subject: r.course_code,
                      marks: r.marks,
                      maxMarks: r.max_marks,
                      percentage: (r.marks / r.max_marks) * 100,
                    }))}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="subject" />
                      <YAxis />
                      <Tooltip 
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="bg-card border border-border p-2 rounded shadow-lg">
                                <p className="font-medium">{payload[0].payload.subject}</p>
                                <p className="text-sm">Marks: {payload[0].payload.marks}/{payload[0].payload.maxMarks}</p>
                                <p className="text-sm">Percentage: {payload[0].payload.percentage.toFixed(2)}%</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Legend />
                      <Bar dataKey="marks" fill="#3b82f6" name="Marks Obtained" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* No Results Message */}
        {results.length === 0 && enrollmentNumber && !loading && (
          <Card>
            <CardContent className="text-center py-8">
              <p className="text-muted-foreground">
                No results found. Please check your enrollment number and try again.
              </p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}