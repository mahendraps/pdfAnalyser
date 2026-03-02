import styles from '../styles/pdf-list.module.css';
import { useState, useEffect, useCallback, useRef } from 'react';
import { debounce } from 'lodash';
import PDFComponent from './pdf';

const DEFAULT_FETCH_TIMEOUT_MS = 300000; // 5 minutes for AI operations

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      // Add headers to indicate long-running request
      headers: {
        ...options.headers,
        'x-proxy-timeout': timeoutMs.toString(),
      },
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Request timed out after ${timeoutMs/1000} seconds. This may be due to long-running AI processing. Please try again.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export default function PdfList() {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filter, setFilter] = useState();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [uploadMessage, setUploadMessage] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const didFetchRef = useRef(false);
  const fileInputRef = useRef(null);
  const apiBase = process.env.NEXT_PUBLIC_API_URL || '/api';

  useEffect(() => {
    if (!didFetchRef.current) {
      didFetchRef.current = true;
      fetchPdfs();
    }
  }, []);

  async function fetchPdfs(selected) {
    setIsLoading(true);
    setError('');

    let path = '/pdfs/all';
    if (selected !== undefined) {
      path = `/pdfs/all?selected=${selected}`;
    }

    try {
      const res = await fetchWithTimeout(apiBase + path, {}, 15000);
      if (!res.ok) {
        const raw = await res.text();
        throw new Error(raw || `Request failed with status ${res.status}`);
      }

      const json = await res.json();
      setFiles(json);
    } catch (err) {
      console.error('Error fetching PDFs:', err);
      setFiles([]);
      if (err?.name === 'AbortError') {
        setError('Backend request timed out. Please verify tunnel/backend is up and click Retry.');
      } else {
        setError('Could not load files. Please ensure backend/tunnel is running and refresh.');
      }
    } finally {
      setIsLoading(false);
    }
  }

  const debouncedUpdatePdf = useCallback(debounce((pdf, fieldChanged) => {
    if (pdf.readonly) return;
    updatePdf(pdf, fieldChanged);
  }, 500), []);

  function handlePdfChange(e, id) {
    const target = e.target;
    const value = target.type === 'checkbox' ? target.checked : target.value;
    const name = target.name;
    const copy = [...files];
    const idx = files.findIndex((pdf) => pdf.id === id);
    const changedPdf = { ...files[idx], [name]: value };
    if (changedPdf.readonly) {
      return;
    }
    copy[idx] = changedPdf;
    debouncedUpdatePdf(changedPdf, name);
    setFiles(copy);
  }

  async function updatePdf(pdf, fieldChanged) {
    if (pdf.readonly) return;
    const data = { [fieldChanged]: pdf[fieldChanged] };

    await fetch(apiBase + `/pdfs/${pdf.id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async function handleDeletePdf(id) {
    const item = files.find((pdf) => pdf.id === id);
    if (!item || item.readonly) return;

    const res = await fetch(apiBase + `/pdfs/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' }
    });

    if (res.ok) {
      const copy = files.filter((pdf) => pdf.id !== id);
      setFiles(copy);
    }
  }

  const handleFileChange = (event) => {
    setUploadMessage('');
    setUploadError('');
    setSelectedFile(event.target.files[0]);
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    setUploadMessage('');
    setUploadError('');

    if (!selectedFile) {
      setUploadError('Please select a PDF file to upload.');
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetchWithTimeout(
        apiBase + "/pdfs/upload",
        {
          method: "POST",
          body: formData,
        },
        45000
      );

      if (!response.ok) {
        const raw = await response.text();
        throw new Error(raw || `Upload failed with status ${response.status}`);
      }

      const uploadedPdf = await response.json();

      await fetchPdfs(filter);

      if (filter === true) {
        setUploadMessage(
          `Upload successful: ${uploadedPdf.name}. This file is unselected by default, so switch filter to "See All" or "See Not Selected" to view it.`
        );
      } else {
        setUploadMessage(`Upload successful: ${uploadedPdf.name}`);
      }

      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      console.error('Error uploading file:', err);
      setUploadError(err?.message || 'Error loading file.');
    } finally {
      setIsUploading(false);
    }
  };

  function handleFilterChange(value) {
    setFilter(value);
    fetchPdfs(value);
  }

  return (
    <div className={styles.container}>
      <div className={styles.mainInputContainer}>
        <form onSubmit={handleUpload}>
          <input
            ref={fileInputRef}
            className={styles.mainInput}
            type="file"
            accept=".pdf"
            onChange={handleFileChange}
            disabled={isUploading}
          />
          <button className={styles.loadBtn} type="submit" disabled={isUploading}>
            {isUploading ? 'Uploading...' : 'Load PDF'}
          </button>
        </form>
        {uploadMessage && <div className={styles.uploadSuccess}>{uploadMessage}</div>}
        {uploadError && <div className={styles.uploadError}>{uploadError}</div>}
      </div>
      {isLoading && <div>Loading...</div>}
      {!isLoading && error && (
        <div>
          {error}
          <button className={styles.filterBtn} onClick={() => fetchPdfs(filter)} style={{ marginLeft: '10px' }}>
            Retry
          </button>
        </div>
      )}
      {!isLoading && !error && !files.length && <div>No files found.</div>}
      {files.map((pdf, idx) => (
        <PDFComponent key={pdf.id ?? `readonly-${idx}-${pdf.name}`} pdf={pdf} onDelete={handleDeletePdf} onChange={handlePdfChange} />
      ))}
      <div className={styles.filters}>
        <button className={`${styles.filterBtn} ${filter === undefined && styles.filterActive}`} onClick={() => handleFilterChange()}>See All</button>
        <button className={`${styles.filterBtn} ${filter === true && styles.filterActive}`} onClick={() => handleFilterChange(true)}>See Selected</button>
        <button className={`${styles.filterBtn} ${filter === false && styles.filterActive}`} onClick={() => handleFilterChange(false)}>See Not Selected</button>
      </div>
    </div>
  );
}
