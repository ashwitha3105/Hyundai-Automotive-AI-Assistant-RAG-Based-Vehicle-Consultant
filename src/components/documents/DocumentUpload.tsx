import React, { useRef, useState } from 'react';
import { UploadCloud, FileUp } from 'lucide-react';
import { documentService } from '../../services/documentService';
import type { BrochureDocument } from '../../types/document';
import { extractErrorMessage } from '../../utils/formatResponse';
import { Button } from '../common/Button';
import { ErrorMessage } from '../common/ErrorMessage';

const VEHICLE_OPTIONS = [
  'Auto-detect',
  'Hyundai Alcazar',
  'Hyundai Creta',
  'Hyundai i20',
  'Hyundai Aura',
  'Hyundai Venue',
  'Hyundai Verna',
  'Hyundai Exter',
  'Hyundai Tucson',
  'Hyundai Ioniq 5',
  'Hyundai Grand i10 Nios',
];

interface DocumentUploadProps {
  onUploaded: (doc: BrochureDocument) => void;
}

export function DocumentUpload({ onUploaded }: DocumentUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [vehicleModel, setVehicleModel] = useState('Auto-detect');
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const handleFilePick = (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF brochure files (.pdf) are accepted.');
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select a PDF brochure file first.');
      return;
    }
    setUploading(true);
    setProgress(0);
    setError('');
    try {
      const doc = await documentService.upload(selectedFile, vehicleModel, setProgress);
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      onUploaded(doc);
    } catch (err) {
      setError(extractErrorMessage(err, 'PDF upload failed.'));
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <section className="rounded-xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Upload Hyundai PDF Brochure</h2>
          <p className="text-xs text-slate-500">
            PDFs are validated, parsed page-by-page, chunked, embedded, and indexed into vector storage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="upload-model-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Vehicle Model:
          </label>
          <select
            id="upload-model-select"
            value={vehicleModel}
            onChange={(e) => setVehicleModel(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0057B8]"
          >
            {VEHICLE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFilePick(e.dataTransfer.files?.[0]);
        }}
        className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragActive ? 'border-[#0057B8] bg-blue-50/40' : 'border-slate-300 bg-slate-50/60'
        }`}
      >
        <input
          ref={inputRef}
          id="pdf-file-input"
          type="file"
          accept=".pdf,application/pdf"
          className="sr-only"
          onChange={(e) => handleFilePick(e.target.files?.[0])}
        />
        <UploadCloud className="w-8 h-8 text-[#002C5F] mx-auto mb-2" />
        <p className="text-sm font-medium text-slate-800">
          {selectedFile ? selectedFile.name : 'Drag and drop a Hyundai PDF brochure here'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          {selectedFile
            ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB ready for upload`
            : 'PDF format only · Max 25 MB'}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Browse PDF</span>
          </Button>
          {selectedFile && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={uploading}
              onClick={handleUpload}
            >
              <span>Upload &amp; Index Brochure</span>
            </Button>
          )}
        </div>
      </div>

      {uploading && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-600 tabular-nums">
            <span>Uploading brochure...</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-[#0057B8] transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}
    </section>
  );
}
