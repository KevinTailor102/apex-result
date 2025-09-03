-- Create storage bucket for student photos
INSERT INTO storage.buckets (id, name, public) VALUES ('student-photos', 'student-photos', true);

-- Create storage policies for student photos
CREATE POLICY "Anyone can view student photos" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'student-photos');

CREATE POLICY "Teachers can upload student photos" 
ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'student-photos' AND auth.uid() IN (
  SELECT user_id FROM profiles WHERE role = 'teacher'
));

CREATE POLICY "Teachers can update student photos" 
ON storage.objects 
FOR UPDATE 
USING (bucket_id = 'student-photos' AND auth.uid() IN (
  SELECT user_id FROM profiles WHERE role = 'teacher'
));

CREATE POLICY "Teachers can delete student photos" 
ON storage.objects 
FOR DELETE 
USING (bucket_id = 'student-photos' AND auth.uid() IN (
  SELECT user_id FROM profiles WHERE role = 'teacher'
));