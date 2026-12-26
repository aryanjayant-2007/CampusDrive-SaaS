import { useCallback, useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import FileListTable from '../components/files/FileListTable';
import FilePreviewModal from '../components/files/FilePreviewModal';
import FileDetailsModal from '../components/files/FileDetailsModal';
import ShareFileModal from '../components/files/ShareFileModal';
import { fileService } from '../services/fileService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractErrorMessage } from '../utils/validators';

export default function RecentFiles() {
  const { activeOrgId } = useAuth();
  const { toast } = useToast();
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewFile, setPreviewFile] = useState(null);
  const [detailsFile, setDetailsFile] = useState(null);
  const [shareFile, setShareFile] = useState(null);

  const loadRecent = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    try {
      const res = await fileService.list({ recent: 'true', limit: 25, trashed: 'false' });
      setFiles(res.files || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, toast]);

  useEffect(() => {
    loadRecent();
    const handler = () => loadRecent();
    window.addEventListener('campusdrive:org-changed', handler);
    return () => window.removeEventListener('campusdrive:org-changed', handler);
  }, [loadRecent]);

  const handleDownload = async (file) => {
    try {
      const res = await fileService.getSignedUrl(file.id, 'download');
      window.open(res.url, '_blank', 'noreferrer');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleTrash = async (file) => {
    try {
      await fileService.remove(file.id);
      toast.success(`"${file.name}" moved to Trash.`);
      loadRecent();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Recent Files"
        description="Quickly revisit the most recently uploaded and updated files in your organization."
      />
      {loading ? (
        <LoadingSpinner />
      ) : files.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No recent files yet"
          description="Files uploaded or edited inside this workspace will appear here."
        />
      ) : (
        <FileListTable
          files={files}
          onPreview={setPreviewFile}
          onDownload={handleDownload}
          onShare={setShareFile}
          onDetails={setDetailsFile}
          onDelete={handleTrash}
        />
      )}
      <FilePreviewModal file={previewFile} open={Boolean(previewFile)} onClose={() => setPreviewFile(null)} onDownload={handleDownload} />
      <FileDetailsModal file={detailsFile} open={Boolean(detailsFile)} onClose={() => setDetailsFile(null)} />
      <ShareFileModal file={shareFile} open={Boolean(shareFile)} onClose={() => setShareFile(null)} />
    </div>
  );
}
