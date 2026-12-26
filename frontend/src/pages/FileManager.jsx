import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Grid2X2,
  Home,
  List,
  Pencil,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FileCard from '../components/files/FileCard';
import FileListTable from '../components/files/FileListTable';
import FileUploadModal from '../components/files/FileUploadModal';
import FilePreviewModal from '../components/files/FilePreviewModal';
import FileDetailsModal from '../components/files/FileDetailsModal';
import ShareFileModal from '../components/files/ShareFileModal';
import RenameModal from '../components/files/RenameModal';
import MoveFileModal from '../components/files/MoveFileModal';
import CreateFolderModal from '../components/files/CreateFolderModal';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useDebounce } from '../hooks/useDebounce';
import { fileService } from '../services/fileService';
import { folderService } from '../services/folderService';
import { FILE_CATEGORIES } from '../utils/constants';
import { extractErrorMessage } from '../utils/validators';

export default function FileManager() {
  const { activeOrgId, activeOrganization, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [view, setView] = useState('grid');
  const [folderStack, setFolderStack] = useState([]); // [{ id, name }]
  const currentFolder = folderStack[folderStack.length - 1] || null;

  const [folders, setFolders] = useState([]);
  const [allFolders, setAllFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const debouncedSearch = useDebounce(search, 300);
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [detailsFile, setDetailsFile] = useState(null);
  const [shareFile, setShareFile] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null); // { type: 'file'|'folder', item }
  const [moveFile, setMoveFile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'file'|'folder', item }
  const [mutating, setMutating] = useState(false);

  const loadVault = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    try {
      const parentKey = currentFolder ? currentFolder.id : 'root';
      const [folderRes, allFoldersRes, fileRes] = await Promise.all([
        debouncedSearch.trim()
          ? Promise.resolve([])
          : folderService.list({ parent_id: parentKey }),
        folderService.list({ all: 'true' }),
        fileService.list({
          folder_id: debouncedSearch.trim() ? undefined : parentKey,
          search: debouncedSearch.trim() || undefined,
          category: category !== 'all' ? category : undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
          trashed: 'false',
        }),
      ]);
      setFolders(folderRes);
      setAllFolders(allFoldersRes);
      setFiles(fileRes.files || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load files.'));
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, currentFolder, debouncedSearch, category, sortBy, sortOrder, toast]);

  useEffect(() => {
    loadVault();
    const handler = () => {
      setFolderStack([]);
      loadVault();
    };
    window.addEventListener('campusdrive:org-changed', handler);
    return () => window.removeEventListener('campusdrive:org-changed', handler);
  }, [loadVault]);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const handleDownload = async (file) => {
    try {
      const res = await fileService.getSignedUrl(file.id, 'download');
      const link = document.createElement('a');
      link.href = res.url;
      link.download = file.name;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(`Downloading "${file.name}"`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCreateFolder = async ({ name, color }) => {
    setCreatingFolder(true);
    try {
      await folderService.create({
        name,
        color,
        parent_id: currentFolder?.id || null,
      });
      toast.success(`Folder "${name}" created.`);
      setFolderModalOpen(false);
      loadVault();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleRename = async (newName) => {
    if (!renameTarget) return;
    setMutating(true);
    try {
      if (renameTarget.type === 'file') {
        await fileService.update(renameTarget.item.id, { name: newName });
      } else {
        await folderService.update(renameTarget.item.id, { name: newName });
      }
      toast.success('Renamed successfully.');
      setRenameTarget(null);
      loadVault();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setMutating(false);
    }
  };

  const handleMove = async (targetFolderId) => {
    if (!moveFile) return;
    setMutating(true);
    try {
      await fileService.update(moveFile.id, { folder_id: targetFolderId });
      toast.success('File moved successfully.');
      setMoveFile(null);
      loadVault();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setMutating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setMutating(true);
    try {
      if (deleteTarget.type === 'file') {
        await fileService.remove(deleteTarget.item.id);
        toast.success(`"${deleteTarget.item.name}" moved to Trash.`);
      } else {
        await folderService.remove(deleteTarget.item.id);
        toast.success(`Folder "${deleteTarget.item.name}" deleted.`);
      }
      setDeleteTarget(null);
      loadVault();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setMutating(false);
    }
  };

  const remainingBytes = Math.max(
    0,
    Number(activeOrganization?.storage_limit_bytes || 536870912) -
      Number(activeOrganization?.storage_used_bytes || 0)
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Files"
        description="Upload, organize, preview, and share files inside your private organization vault."
        actions={
          <>
            <Button variant="secondary" onClick={() => setFolderModalOpen(true)}>
              <FolderPlus className="h-4 w-4" />
              New Folder
            </Button>
            <Button onClick={() => setUploadOpen(true)}>
              <UploadCloud className="h-4 w-4" />
              Upload Files
            </Button>
          </>
        }
      />

      {/* Breadcrumbs & Toolbar */}
      <div className="surface-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap items-center gap-1.5 text-sm">
          <button
            type="button"
            onClick={() => setFolderStack([])}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-medium transition ${
              folderStack.length === 0
                ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            Root
          </button>
          {folderStack.map((folder, index) => (
            <div key={folder.id} className="flex items-center gap-1.5">
              <ChevronRight className="h-4 w-4 text-slate-400" />
              <button
                type="button"
                onClick={() => setFolderStack((prev) => prev.slice(0, index + 1))}
                className={`rounded-lg px-2 py-1 font-medium transition ${
                  index === folderStack.length - 1
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {folder.name}
              </button>
            </div>
          ))}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {FILE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(':');
              setSortBy(sb);
              setSortOrder(so);
            }}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="created_at:desc">Newest first</option>
            <option value="created_at:asc">Oldest first</option>
            <option value="name:asc">Name (A–Z)</option>
            <option value="name:desc">Name (Z–A)</option>
            <option value="size_bytes:desc">Largest first</option>
          </select>

          <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setView('grid')}
              className={`rounded-md p-1.5 ${view === 'grid' ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300' : 'text-slate-400'}`}
              title="Grid view"
            >
              <Grid2X2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`rounded-md p-1.5 ${view === 'list' ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300' : 'text-slate-400'}`}
              title="List view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading vault contents..." />
      ) : (
        <>
          {/* Folders Section */}
          {folders.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Folders ({folders.length})
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {folders.map((folder) => (
                  <div
                    key={folder.id}
                    className="surface-card group flex items-center justify-between gap-2 p-3.5 transition hover:border-brand-300 dark:hover:border-brand-700"
                  >
                    <button
                      type="button"
                      onClick={() => setFolderStack((prev) => [...prev, { id: folder.id, name: folder.name }])}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <Folder
                        className="h-7 w-7 shrink-0"
                        style={{ color: folder.color || '#4F46E5', fill: `${folder.color || '#4F46E5'}22` }}
                      />
                      <span className="truncate text-sm font-semibold text-slate-800 group-hover:text-brand-600 dark:text-slate-100 dark:group-hover:text-brand-400">
                        {folder.name}
                      </span>
                    </button>
                    <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => setRenameTarget({ type: 'folder', item: folder })}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        title="Rename folder"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'folder', item: folder })}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                        title="Delete folder"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Files Section */}
          {files.length === 0 && folders.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title={debouncedSearch ? 'No matching files found' : 'This folder is empty'}
              description={
                debouncedSearch
                  ? 'Try adjusting your search query or file type filter.'
                  : 'Upload documents, presentations, images, or archives to populate this workspace.'
              }
              action={
                !debouncedSearch && (
                  <Button onClick={() => setUploadOpen(true)}>
                    <UploadCloud className="h-4 w-4" />
                    Upload Files
                  </Button>
                )
              }
            />
          ) : files.length > 0 ? (
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Files ({files.length})
              </h2>
              {view === 'grid' ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {files.map((file) => (
                    <FileCard
                      key={file.id}
                      file={file}
                      onPreview={setPreviewFile}
                      onDownload={handleDownload}
                      onShare={setShareFile}
                      onRename={(item) => setRenameTarget({ type: 'file', item })}
                      onMove={setMoveFile}
                      onDetails={setDetailsFile}
                      onDelete={(item) => setDeleteTarget({ type: 'file', item })}
                    />
                  ))}
                </div>
              ) : (
                <FileListTable
                  files={files}
                  onPreview={setPreviewFile}
                  onDownload={handleDownload}
                  onShare={setShareFile}
                  onRename={(item) => setRenameTarget({ type: 'file', item })}
                  onMove={setMoveFile}
                  onDetails={setDetailsFile}
                  onDelete={(item) => setDeleteTarget({ type: 'file', item })}
                />
              )}
            </div>
          ) : null}
        </>
      )}

      {/* Modals */}
      <FileUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        folderId={currentFolder?.id || null}
        maxFileSizeBytes={Number(activeOrganization?.max_file_size_bytes || 26214400)}
        remainingBytes={remainingBytes}
        onUploaded={async () => {
          await refreshProfile();
          loadVault();
        }}
      />

      <CreateFolderModal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        onCreate={handleCreateFolder}
        loading={creatingFolder}
      />

      <FilePreviewModal
        file={previewFile}
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownload}
      />

      <FileDetailsModal
        file={detailsFile}
        open={Boolean(detailsFile)}
        onClose={() => setDetailsFile(null)}
      />

      <ShareFileModal
        file={shareFile}
        open={Boolean(shareFile)}
        onClose={() => setShareFile(null)}
      />

      <RenameModal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title={renameTarget?.type === 'folder' ? 'Rename Folder' : 'Rename File'}
        initialValue={renameTarget?.item?.name || ''}
        onConfirm={handleRename}
        loading={mutating}
      />

      <MoveFileModal
        open={Boolean(moveFile)}
        onClose={() => setMoveFile(null)}
        file={moveFile}
        folders={allFolders}
        onConfirm={handleMove}
        loading={mutating}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={mutating}
        danger
        title={deleteTarget?.type === 'folder' ? 'Delete Folder?' : 'Move File to Trash?'}
        message={
          deleteTarget?.type === 'folder'
            ? `Folder "${deleteTarget?.item?.name}" will be removed. Any files inside will be moved safely to its parent directory.`
            : `"${deleteTarget?.item?.name}" will be moved to Trash. You can restore it anytime before permanent deletion.`
        }
        confirmText={deleteTarget?.type === 'folder' ? 'Delete Folder' : 'Move to Trash'}
      />
    </div>
  );
}
