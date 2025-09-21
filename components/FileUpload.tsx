
import React, { useState, useCallback } from 'react';
import { UploadIcon } from './icons/UploadIcon';

interface FileUploadProps {
  onFileUpload: (file: File | string) => void;
  disabled: boolean;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileUpload, disabled }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [text, setText] = useState('');

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true);
    } else if (e.type === 'dragleave') {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileUpload(e.dataTransfer.files[0]);
    }
  }, [onFileUpload]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileUpload(e.target.files[0]);
    }
  };
  
  const handleTextSubmit = () => {
    if (text.trim()) {
        onFileUpload(text.trim());
    }
  };

  return (
    <div className="w-full max-w-4xl p-8 bg-gray-800 border-2 border-dashed border-gray-600 rounded-2xl text-center transition-all duration-300">
        <h2 className="text-2xl font-semibold mb-4 text-white">Upload Your Legal Document</h2>
        <p className="text-gray-400 mb-6">Analyze any legal document by uploading a file or pasting the text below.</p>

        <div 
            onDragEnter={handleDrag} 
            onDragLeave={handleDrag} 
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`relative p-10 border-2 border-dashed rounded-xl transition-colors duration-300 ${isDragging ? 'border-blue-500 bg-gray-700/50' : 'border-gray-500 hover:border-blue-500'}`}
        >
            <input
                type="file"
                id="file-upload"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                onChange={handleFileChange}
                accept="image/png, image/jpeg, image/webp, application/pdf"
                disabled={disabled}
            />
            <label htmlFor="file-upload" className="flex flex-col items-center justify-center cursor-pointer">
                <UploadIcon className="w-12 h-12 text-gray-400 mb-4" />
                <p className="text-lg font-medium text-white">Drag & drop a file or <span className="text-blue-400 font-semibold">click to upload</span></p>
                <p className="text-sm text-gray-400 mt-1">Supports: PNG, JPG, WEBP, PDF</p>
            </label>
        </div>

        <div className="flex items-center my-8">
            <hr className="flex-grow border-t border-gray-600"/>
            <span className="px-4 text-gray-400 font-semibold">OR</span>
            <hr className="flex-grow border-t border-gray-600"/>
        </div>

        <div className="flex flex-col items-start">
             <label htmlFor="text-input" className="text-lg font-medium text-white mb-2">Paste Document Text</label>
            <textarea
                id="text-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the full text of your legal document here..."
                className="w-full h-48 p-4 bg-gray-900 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                disabled={disabled}
            />
            <button
                onClick={handleTextSubmit}
                disabled={disabled || !text.trim()}
                className="mt-4 self-end bg-blue-600 text-white font-bold py-2 px-6 rounded-lg hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors duration-300"
            >
                Analyze Text
            </button>
        </div>
    </div>
  );
};

export default FileUpload;
