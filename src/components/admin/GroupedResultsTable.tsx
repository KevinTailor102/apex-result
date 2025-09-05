import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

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

interface GroupedResultsTableProps {
  results: Result[];
  loading: boolean;
}

export default function GroupedResultsTable({ results, loading }: GroupedResultsTableProps) {
  // Group results by student
  const groupedResults = results.reduce((acc, result) => {
    const studentKey = result.student_id;
    if (!acc[studentKey]) {
      acc[studentKey] = {
        student: result.students,
        results: []
      };
    }
    acc[studentKey].results.push(result);
    return acc;
  }, {} as Record<string, { student: { full_name: string; student_id: string }; results: Result[] }>);

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        <p className="mt-2 text-muted-foreground">Loading results...</p>
      </div>
    );
  }

  if (Object.keys(groupedResults).length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">No results found</p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Student</TableHead>
          <TableHead>Subject Results</TableHead>
          <TableHead>Overall Performance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {Object.entries(groupedResults).map(([studentId, data]) => {
          const passedSubjects = data.results.filter(r => r.grade !== 'F').length;
          const totalSubjects = data.results.length;
          const overallPassRate = totalSubjects > 0 ? Math.round((passedSubjects / totalSubjects) * 100) : 0;
          
          return (
            <TableRow key={studentId}>
              <TableCell>
                <div>
                  <div className="font-medium">{data.student.full_name}</div>
                  <div className="text-sm text-muted-foreground">{data.student.student_id}</div>
                </div>
              </TableCell>
              <TableCell>
                <div className="space-y-2 max-w-2xl">
                  {data.results.map((result) => (
                    <Card key={result.id} className="p-3 bg-muted/30">
                      <div className="grid grid-cols-5 gap-2 items-center text-sm">
                        <div>
                          <div className="font-medium">{result.courses.course_name}</div>
                          <div className="text-xs text-muted-foreground">{result.courses.course_code}</div>
                        </div>
                        <div>
                          <Badge variant="outline" className="text-xs">
                            {result.marks}/{result.max_marks}
                          </Badge>
                        </div>
                        <div>
                          <Badge variant={result.grade === 'F' ? 'destructive' : 'default'} className="text-xs">
                            {result.grade}
                          </Badge>
                        </div>
                        <div>
                          <Badge variant="secondary" className="text-xs">{result.exam_type}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {result.exam_date ? new Date(result.exam_date).toLocaleDateString() : 'N/A'}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </TableCell>
              <TableCell>
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium">Pass Rate:</span>
                    <Badge variant={overallPassRate >= 60 ? 'default' : 'destructive'}>
                      {overallPassRate}%
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {passedSubjects}/{totalSubjects} subjects passed
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Status: {overallPassRate >= 60 ? 'PASS' : 'FAIL'}
                  </div>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}