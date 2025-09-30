import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { BarChart3, PieChart as PieIcon, RefreshCw } from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';

interface Course {
  id: string;
  course_name: string;
}

interface ResultRow {
  marks: number;
  max_marks: number | null;
  course_id: string;
}

export default function AnalyticsPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // SEO
    document.title = 'Results Analytics – Admin | RMS';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Admin analytics dashboard: pass/fail rates and course performance charts.'
      );
    } else {
      const m = document.createElement('meta');
      m.setAttribute('name', 'description');
      m.setAttribute(
        'content',
        'Admin analytics dashboard: pass/fail rates and course performance charts.'
      );
      document.head.appendChild(m);
    }
    const linkCanonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (linkCanonical) {
      linkCanonical.href = `${window.location.origin}/admin/analytics`;
    } else {
      const l = document.createElement('link');
      l.setAttribute('rel', 'canonical');
      l.setAttribute('href', `${window.location.origin}/admin/analytics`);
      document.head.appendChild(l);
    }
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [coursesRes, resultsRes] = await Promise.all([
        supabase.from('courses').select('id, course_name'),
        supabase.from('results').select('marks, max_marks, course_id'),
      ]);

      setCourses(coursesRes.data || []);
      const rawResults = (resultsRes.data || []).map((r) => ({
        ...r,
        max_marks: r.max_marks ?? 100,
      })) as ResultRow[];
      setResults(rawResults);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const overallData = useMemo(() => {
    if (!results.length) return [
      { name: 'Pass', value: 0 },
      { name: 'Fail', value: 0 },
    ];

    let pass = 0;
    let fail = 0;
    for (const r of results) {
      const max = r.max_marks ?? 100;
      if (max <= 0) continue;
      const pct = (r.marks / max) * 100;
      if (pct >= 40) pass++; else fail++;
    }
    return [
      { name: 'Pass', value: pass },
      { name: 'Fail', value: fail },
    ];
  }, [results]);

  const perCourseData = useMemo(() => {
    const map = new Map<string, { total: number; pass: number }>();
    for (const r of results) {
      const entry = map.get(r.course_id) || { total: 0, pass: 0 };
      entry.total += 1;
      const max = r.max_marks ?? 100;
      if (max > 0 && (r.marks / max) * 100 >= 40) entry.pass += 1;
      map.set(r.course_id, entry);
    }
    const items = Array.from(map.entries()).map(([courseId, v]) => {
      const course = courses.find((c) => c.id === courseId);
      const name = course?.course_name || 'Unknown';
      const passRate = v.total ? Math.round((v.pass / v.total) * 100) : 0;
      return { course: name, passRate };
    });
    // Sort by pass rate desc, top 10 for readability
    return items.sort((a, b) => b.passRate - a.passRate).slice(0, 10);
  }, [results, courses]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <BarChart3 className="h-6 w-6 text-primary mr-3" />
              <h1 className="text-xl font-semibold text-foreground">Admin Analytics</h1>
            </div>
            <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground mb-2">Graph-wise Analysis</h2>
          <p className="text-muted-foreground">How many students pass or fail, and course-wise pass rate.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center"><PieIcon className="h-5 w-5 mr-2" /> Overall Pass vs Fail</CardTitle>
              <CardDescription>Passing threshold set at 40% of max marks</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      dataKey="value"
                      data={overallData}
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      label
                    >
                      {overallData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.name === 'Pass' ? 'hsl(var(--primary))' : 'hsl(var(--destructive))'}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top Courses by Pass Rate</CardTitle>
              <CardDescription>Shows up to 10 courses</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer>
                  <BarChart data={perCourseData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="course" tick={{ fontSize: 12 }} interval={0} angle={-25} textAnchor="end" height={70} />
                    <YAxis unit="%" />
                    <Tooltip />
                    <Bar dataKey="passRate" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {loading && (
          <p className="text-sm text-muted-foreground mt-4">Loading analytics...</p>
        )}
      </main>
    </div>
  );
}
