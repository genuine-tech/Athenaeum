import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';

// GET /api/resources/[id] - Fetch single resource details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createServiceClient();

  try {
    const { data: resource, error } = await supabase
      .from('resources')
      .select(`
        *,
        subjects(id, name, code, department),
        profiles!uploader_id(id, full_name, role)
      `)
      .eq('id', id)
      .single();

    if (error || !resource) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    return NextResponse.json({ resource });
  } catch (err) {
    console.error('Resource fetch error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/resources/[id] - Permanently delete resource and associated storage file
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createServiceClient();

  try {
    const authHeader = request.headers.get('authorization');
    let userId: string | null = null;
    let userRole = 'student';

    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user } } = await supabase.auth.getUser(token);
      if (user) {
        userId = user.id;
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single();
        userRole = profile?.role || 'student';
      }
    }

    // Fetch resource to get file_url and uploader_id
    const { data: resource, error: fetchError } = await supabase
      .from('resources')
      .select('id, uploader_id, file_url')
      .eq('id', id)
      .single();

    if (fetchError || !resource) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    // Verify ownership or faculty/admin rights (or if service key is used)
    const serviceKey = request.headers.get('x-service-key');
    const isService = serviceKey === process.env.SUPABASE_SERVICE_ROLE_KEY;
    const isOwner = userId && userId === resource.uploader_id;
    const isStaff = ['faculty', 'admin'].includes(userRole);

    if (!isService && !isOwner && !isStaff) {
      return NextResponse.json({ error: 'Unauthorized to delete this resource' }, { status: 403 });
    }

    // Try to remove file from Supabase storage if it points to this bucket
    if (resource.file_url) {
      try {
        const urlObj = new URL(resource.file_url);
        const marker = '/storage/v1/object/public/resources/';
        const markerIndex = urlObj.pathname.indexOf(marker);
        if (markerIndex !== -1) {
          const filePath = decodeURIComponent(urlObj.pathname.substring(markerIndex + marker.length));
          if (filePath) {
            await supabase.storage.from('resources').remove([filePath]);
          }
        }
      } catch (storageErr) {
        console.warn('Could not extract/delete storage file:', storageErr);
      }
    }

    // Delete resource row (cascades to resource_chunks, resource_feedback, generated_aids)
    const { error: deleteError } = await supabase
      .from('resources')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Delete error:', deleteError);
      return NextResponse.json({ error: 'Failed to delete resource' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Resource permanently deleted' });
  } catch (err) {
    console.error('Resource delete error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
