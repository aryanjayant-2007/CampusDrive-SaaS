import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import Button from '../ui/Button';

export default function MoveFileModal({ open, onClose, file, folders = [], onConfirm, loading = false }) {
  const [targetFolder, setTargetFolder] = useState('');

  useEffect(() => {
    setTargetFolder(file?.folder_id || '');
  }, [file, open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm(targetFolder || null);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Move "${file?.name || 'file'}"`}
      description="Select a destination folder within your organization."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="move-file-form" loading={loading}>
            Move File
          </Button>
        </>
      }
    >
      <form id="move-file-form" onSubmit={handleSubmit}>
        <Select
          label="Destination Folder"
          value={targetFolder}
          onChange={(e) => setTargetFolder(e.target.value)}
        >
          <option value="">Root Directory</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </Select>
      </form>
    </Modal>
  );
}
