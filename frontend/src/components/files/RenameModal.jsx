import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function RenameModal({ open, onClose, title = 'Rename', initialValue = '', onConfirm, loading = false }) {
  const [name, setName] = useState(initialValue);

  useEffect(() => {
    setName(initialValue);
  }, [initialValue, open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onConfirm(name.trim());
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="rename-form" loading={loading}>
            Save Name
          </Button>
        </>
      }
    >
      <form id="rename-form" onSubmit={handleSubmit}>
        <Input
          label="New Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
      </form>
    </Modal>
  );
}
