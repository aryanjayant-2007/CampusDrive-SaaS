import { useState } from 'react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';
import { FOLDER_COLORS } from '../../utils/constants';

export default function CreateFolderModal({ open, onClose, onCreate, loading = false }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[0]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate({ name: name.trim(), color });
    setName('');
    setColor(FOLDER_COLORS[0]);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Folder"
      description="Organize your organization’s files with tenant-scoped folders."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="create-folder-form" loading={loading}>
            Create Folder
          </Button>
        </>
      }
    >
      <form id="create-folder-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Folder Name"
          placeholder="e.g., Semester 6 Notes"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Accent Color</p>
          <div className="flex flex-wrap gap-2">
            {FOLDER_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                className={`h-7 w-7 rounded-full transition ${
                  color === hex ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900' : ''
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Select color ${hex}`}
              />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
