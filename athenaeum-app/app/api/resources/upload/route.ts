import { matchesUploadSignature } from '@/lib/upload-signature';
import { hasStaffAccess } from '@/lib/campus-access';
import { fileIssue, normalizeUploadFile } from '@/lib/upload-file';
import { uploadSubjectId } from '@/lib/upload-subject';
import { after, NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { processResource } from '../[id]/process/process-resource';

// F-02: Resource Upload
// POST — Upload file to Storage, insert resources row (status=processing)
export async function POST(request: NextRequest) {
  const supabase = createServiceClient();

  try {
    // Verify auth
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const inputFile = formData.get('file');
    const title = formData.get('title');
    const requestedSubject = formData.get('subject_id');
    const requestedVersion = formData.get('supersedes_resource_id');

    if (!(inputFile instanceof File) || formData.getAll('file').length !== 1 ||
        typeof title !== 'string' || !title.trim()) {
      return NextResponse.json({ error: 'Choose one file and enter a title.' }, { status: 400 });
    }

    const file = normalizeUploadFile(inputFile);
    const issue = fileIssue(file);
    if (issue) {
      return NextResponse.json({ error: issue.message }, { status: issue.status });
    }

    const subjectId = typeof requestedSubject === 'string' ? uploadSubjectId(requestedSubject) : '';
    if (requestedSubject && !subjectId) {
      return NextResponse.json({ error: 'Choose a listed subject or use automatic detection.' }, { status: 400 });
    }
    if (subjectId) {
      const { data: subject, error: subjectError } = await supabase
        .from('subjects')
        .select('id')
        .eq('id', subjectId)
        .maybeSingle();
      if (subjectError) {
        return NextResponse.json({ error: 'Could not check the subject. Try again.' }, { status: 503 });
      }
      if (!subject) {
        return NextResponse.json({ error: 'That subject is no longer listed. Choose another subject or use automatic detection.' }, { status: 400 });
      }
    }

    let supersedesResourceId: string | null = null;
    const versionId = typeof requestedVersion === 'string' ? uploadSubjectId(requestedVersion) : '';
    if (subjectId && versionId) {
      let versions = supabase
        .from('resources')
        .select('id')
        .eq('id', versionId)
        .eq('subject_id', subjectId)
        .eq('status', 'ready');
      if (!hasStaffAccess(user)) versions = versions.eq('uploader_id', user.id);
      const { data: previous, error: versionError } = await versions.maybeSingle();
      if (versionError) {
        return NextResponse.json({ error: 'Could not check the older resource. Try again.' }, { status: 503 });
      }
      supersedesResourceId = previous?.id ?? null;
    }

    // Upload to Supabase Storage
    const fileExt = file.name.split('.').pop();
    const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
    
    const arrayBuffer = await file.arrayBuffer();
    if (!matchesUploadSignature(file.type, new Uint8Array(arrayBuffer))) {
      return NextResponse.json({ error: 'The file contents do not match its format. Export it again and retry.' }, { status: 415 });
    }
    const bucket = supabase.storage.from('resources');
    const { error: uploadError } = await bucket.upload(fileName, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
    }

    // Get public URL
    const { data: { publicUrl } } = bucket.getPublicUrl(fileName);

    // Insert resource row
    const { data: resource, error: insertError } = await supabase
      .from('resources')
      .insert({
        uploader_id: user.id,
        subject_id: subjectId || null,
        title: title.trim(),
        file_url: publicUrl,
        file_type: file.type,
        status: 'processing',
        supersedes_resource_id: supersedesResourceId,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Insert error:', insertError);
      // SQL data and constraint errors confirm the insert was rolled back.
      // A lost database response may still have created a row that needs the file.
      if (/^(22|23)/.test(insertError.code)) {
        const { error: cleanupError } = await bucket.remove([fileName]);
        if (cleanupError) console.error('Upload cleanup error:', cleanupError);
        if (insertError.code === '23503' && !cleanupError) {
          return NextResponse.json({ error: 'A selected item changed while saving. Review the details and try again.' }, { status: 400 });
        }
      }
      return NextResponse.json({ error: 'Failed to save resource' }, { status: 500 });
    }

    after(async () => {
      const response = await processResource(resource.id);
      if (!response.ok) console.error('Resource processing returned status', response.status);
    });

    return NextResponse.json({ 
      resource,
      replacementSkipped: Boolean(requestedVersion && !supersedesResourceId),
      message: 'Upload successful. AI classification in progress...' 
    }, { status: 201 });

  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
