import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { GraduationCap, User, Calendar, MapPin, Phone, Mail, Award, TrendingUp } from 'lucide-react';

interface StudentResult {
  id: string;
  marks: number;
  max_marks: number;
  grade: string;
  exam_type: string;
  exam_date: string;
  courses: {
    course_name: string;
    course_code: string;
    credits: number;
  };
}

interface StudentProfile {
  id: string;
  student_id: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  date_of_birth: string;
  enrollment_date: string;
  status: string;
}

export default function StudentResultPage() {
  const { user, userRole, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [results, setResults] = useState<StudentResult[]>([]);
  const [loading, setLoading] = useState(true);
  const effectiveRole = userRole ?? ((user as any)?.user_metadata?.role ?? null);

  useEffect(() => {
    if (effectiveRole === 'student') {
      fetchStudentData();
    }
  }, [effectiveRole, user]);

  const fetchStudentData = async () => {
    if (!user) return;

    try {
      // Use the authenticated user's email to find the student record
      const email = user.email;
      if (!email) throw new Error('No email found for user');
      
      const { data: studentData, error: studentError } = await supabase
        .from('students')
        .select('*')
        .eq('email', email)
        .maybeSingle();

      if (studentError) throw studentError;
      if (!studentData) {
        setStudentProfile(null);
        return;
      }
      setStudentProfile(studentData);

      if (studentError) throw studentError;
      setStudentProfile(studentData);

      // Get student results
      const { data: resultsData, error: resultsError } = await supabase
        .from('results')
        .select(`
          *,
          courses(course_name, course_code, credits)
        `)
        .eq('student_id', studentData.id)
        .order('exam_date', { ascending: false });

      if (resultsError) throw resultsError;
      setResults(resultsData || []);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch your academic data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getPhotoUrl = (studentId: string) => {
    const { data } = supabase.storage
      .from('student-photos')
      .getPublicUrl(`${studentId}.jpg`);
    return data.publicUrl;
  };

  const calculateSPI = (semesterResults: StudentResult[]) => {
    if (semesterResults.length === 0) return 0;
    
    let totalGradePoints = 0;
    let totalCredits = 0;
    
    semesterResults.forEach(result => {
      const gradePoint = getGradePoint(result.grade);
      totalGradePoints += gradePoint * result.courses.credits;
      totalCredits += result.courses.credits;
    });
    
    return totalCredits > 0 ? (totalGradePoints / totalCredits).toFixed(2) : '0.00';
  };

  const calculateCGPA = () => {
    if (results.length === 0) return '0.00';
    
    let totalGradePoints = 0;
    let totalCredits = 0;
    
    results.forEach(result => {
      const gradePoint = getGradePoint(result.grade);
      totalGradePoints += gradePoint * result.courses.credits;
      totalCredits += result.courses.credits;
    });
    
    return totalCredits > 0 ? (totalGradePoints / totalCredits).toFixed(2) : '0.00';
  };

  const getGradePoint = (grade: string) => {
    const gradePoints: { [key: string]: number } = {
      'A+': 10, 'A': 9, 'B+': 8, 'B': 7, 'C+': 6, 'C': 5, 'D': 4, 'F': 0
    };
    return gradePoints[grade] || 0;
  };

  const getOverallStatus = () => {
    const failedSubjects = results.filter(result => result.grade === 'F');
    return failedSubjects.length === 0 ? 'PASS' : 'FAIL';
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (effectiveRole !== 'student') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">Access denied. Students only.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading your results...</p>
        </div>
      </div>
    );
  }

  if (!studentProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card>
          <CardContent className="pt-6 text-center">
            <User className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              No student profile found. Please contact administration.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentSPI = calculateSPI(results.slice(0, 6)); // Assuming 6 subjects per semester
  const cgpa = calculateCGPA();
  const overallStatus = getOverallStatus();

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center items-center mb-4">
            <GraduationCap className="h-12 w-12 text-primary mr-3" />
            <div>
              <h1 className="text-3xl font-bold text-foreground">Academic Marksheet</h1>
              <p className="text-muted-foreground">Result Management System</p>
            </div>
          </div>
        </div>

        {/* Student Information Card */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Student Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex justify-center md:justify-start">
                <Avatar className="h-32 w-32">
                  <AvatarImage src={getPhotoUrl(studentProfile.student_id)} />
                  <AvatarFallback className="text-2xl">
                    {studentProfile.full_name.split(' ').map(n => n[0]).join('')}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-muted-foreground">Full Name</p>
                    <p className="font-semibold">{studentProfile.full_name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Student ID</p>
                    <Badge variant="outline" className="font-mono">
                      {studentProfile.student_id}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{studentProfile.email}</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{studentProfile.phone || 'Not provided'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">
                      Enrolled: {studentProfile.enrollment_date ? 
                        new Date(studentProfile.enrollment_date).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{studentProfile.address || 'Not provided'}</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Academic Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Current SPI</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{currentSPI}</div>
              <p className="text-xs text-muted-foreground">Semester Performance</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">CGPA</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{cgpa}</div>
              <p className="text-xs text-muted-foreground">Cumulative Grade Point</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {results.reduce((sum, result) => sum + result.courses.credits, 0)}
              </div>
              <p className="text-xs text-muted-foreground">Credits Attempted</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Result Status</CardTitle>
            </CardHeader>
            <CardContent>
              <Badge 
                variant={overallStatus === 'PASS' ? 'default' : 'destructive'}
                className="text-lg px-3 py-1"
              >
                {overallStatus}
              </Badge>
              <p className="text-xs text-muted-foreground mt-1">Overall Status</p>
            </CardContent>
          </Card>
        </div>

        {/* Results Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5" />
              Subject-wise Results
            </CardTitle>
            <CardDescription>
              Detailed breakdown of your academic performance
            </CardDescription>
          </CardHeader>
          <CardContent>
            {results.length === 0 ? (
              <div className="text-center py-8">
                <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No results available yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-2 font-semibold">Course Code</th>
                      <th className="text-left py-3 px-2 font-semibold">Course Name</th>
                      <th className="text-center py-3 px-2 font-semibold">Credits</th>
                      <th className="text-center py-3 px-2 font-semibold">Marks</th>
                      <th className="text-center py-3 px-2 font-semibold">Grade</th>
                      <th className="text-center py-3 px-2 font-semibold">Exam Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((result) => (
                      <tr key={result.id} className="border-b border-border hover:bg-muted/50">
                        <td className="py-3 px-2">
                          <Badge variant="outline">{result.courses.course_code}</Badge>
                        </td>
                        <td className="py-3 px-2 font-medium">{result.courses.course_name}</td>
                        <td className="py-3 px-2 text-center">{result.courses.credits}</td>
                        <td className="py-3 px-2 text-center">
                          <Badge variant="outline">
                            {result.marks}/{result.max_marks}
                          </Badge>
                        </td>
                        <td className="py-3 px-2 text-center">
                          <Badge variant={result.grade === 'F' ? 'destructive' : 'default'}>
                            {result.grade}
                          </Badge>
                        </td>
                        <td className="py-3 px-2 text-center">
                          <Badge variant="secondary">{result.exam_type}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-muted-foreground">
          <Separator className="mb-4" />
          <p>This is an official academic transcript generated by the Result Management System</p>
          <p>Generated on: {new Date().toLocaleDateString()}</p>
        </div>
      </div>
    </div>
  );
}