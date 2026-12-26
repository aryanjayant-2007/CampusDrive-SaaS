import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FileListTable from '../components/files/FileListTable';
import { fileService } from '../services/fileService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractErrorMessage } from '../utils/validators';

export default function Trash() {
  const { activeOrgId, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permTarget, setPermTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTrash = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    try {
      const res = await fileService.list({ trashed: 'true', sort_by: 'deleted_at', sort_order: 'desc' });
      setFiles(res.files || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, toast]);

  useEffect(() => {
    loadTrash();
    const handler = () => loadTrash();
    window.addEventListener('campusdrive:org-changed', handler);
    return () => window.removeEventListener('campusdrive:org-changed', handler);
  }, [loadTrash]);

  const handleRestore = async (file) => {
    try {
      await fileService.update(file.id, { restore: true });
      toast.success(`"${file.name}" restored to your vault.`);
      loadTrash();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handlePermanentDelete = async () => {
    if (!permTarget) return;
    setDeleting(true);
    try {
      await fileService.remove(permTarget.id, { permanent: true });
      toast.success(`"${permTarget.name}" permanently deleted and storage quota freed.`);
      setPermTarget(null);
      await refreshProfile();
      loadTrash();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Trash"
        description="Items in Trash count toward storage quota until permanently deleted."
      />
      {loading ? (
        <LoadingSpinner />
      ) : files.length === 0 ? (
        <EmptyState
          icon={Trash2}
          title="Trash is empty"
          description="Deleted files appear here so you can safely restore them or permanently free up storage."
        />
      ) : (
        <FileListTable
          files={files}
          trashed
          onRestore={handleRestore}
          onDelete={setPermTarget}
        />
      )}

      <ConfirmDialog
        open={Boolean(permTarget)}
        onClose={() => setPermTarget(null)}
        onConfirm={handlePermanentDelete}
        loading={deleting}
        danger
        title="Permanently Delete File?"
        message={`"${permTarget?.name}" will be erased from private storage immediately. This action cannot be undone.`}
        confirmText="Delete Permanently"
      />
    </div>
  );
}
