-- Add teacher_id column to students table to track who added each student
ALTER TABLE public.students 
ADD COLUMN teacher_id UUID REFERENCES auth.users(id);

-- Update existing students to have a teacher_id (set to first teacher found)
UPDATE public.students 
SET teacher_id = (
  SELECT user_id 
  FROM public.profiles 
  WHERE role = 'teacher' 
  LIMIT 1
)
WHERE teacher_id IS NULL;

-- Update RLS policies for students table
DROP POLICY IF EXISTS "Teachers can manage students" ON public.students;

-- Teachers can view all students
CREATE POLICY "Teachers can view all students" 
ON public.students 
FOR SELECT 
USING (auth.uid() IN (
  SELECT user_id FROM public.profiles WHERE role = 'teacher'
));

-- Teachers can insert students (they become the teacher_id)
CREATE POLICY "Teachers can insert students" 
ON public.students 
FOR INSERT 
WITH CHECK (
  auth.uid() IN (SELECT user_id FROM public.profiles WHERE role = 'teacher') 
  AND teacher_id = auth.uid()
);

-- Teachers can update students they added
CREATE POLICY "Teachers can update their students" 
ON public.students 
FOR UPDATE 
USING (
  auth.uid() IN (SELECT user_id FROM public.profiles WHERE role = 'teacher') 
  AND teacher_id = auth.uid()
);

-- Only the teacher who added a student can delete them
CREATE POLICY "Teachers can delete their students" 
ON public.students 
FOR DELETE 
USING (
  auth.uid() IN (SELECT user_id FROM public.profiles WHERE role = 'teacher') 
  AND teacher_id = auth.uid()
);