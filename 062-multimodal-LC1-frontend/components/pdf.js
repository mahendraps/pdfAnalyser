import { useState } from 'react';
import Image from 'next/image';
import styles from '../styles/pdf.module.css';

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

export default function PDFComponent(props) {
  const { pdf, onChange, onDelete } = props;
  const isReadOnly = Boolean(pdf.readonly);
  const isPdfFile = Boolean(pdf.is_pdf);

  // State for Q&A functionality
  const [showQA, setShowQA] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Function to ask a question about the PDF
  const handleAskQuestion = async (e) => {
    e.preventDefault();

    if (isReadOnly || !isPdfFile) {
      setAnswer('Error: Q&A is available only for PDF files.');
      return;
    }

    if (!question.trim()) {
      alert('Please enter a question');
      return;
    }

    setIsLoading(true);
    setAnswer('');

    try {
      const response = await fetchWithTimeout(
        `/api/ask/${pdf.id}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ question: question }),
        },
        300000 // 5 minutes timeout for AI processing
      );

      if (!response.ok) {
        let backendError = 'Could not get an answer. Please try again.';
        const errorText = await response.text();

        if (errorText) {
          try {
            const errorPayload = JSON.parse(errorText);
            backendError =
              errorPayload?.detail ||
              errorPayload?.message ||
              backendError;
          } catch (_) {
            backendError = errorText;
          }
        }

        setAnswer(`Error: ${backendError}`);
        return;
      }

      const data = await response.json();
      setAnswer(data.answer);

    } catch (error) {
      console.error('Error asking question:', error);
      setAnswer(error?.message || 'Error: Could not get an answer. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`${styles.pdfContainer} ${isReadOnly ? styles.readonlyContainer : ''}`}>
      <div className={styles.pdfRow}>
        <input
          className={styles.pdfCheckbox}
          name="selected"
          type="checkbox"
          checked={pdf.selected}
          disabled={isReadOnly}
          onChange={(e) => onChange(e, pdf.id)}
        />
        <input
          className={`${styles.pdfInput} ${isReadOnly ? styles.readonlyInput : ''}`}
          autoComplete="off"
          name="name"
          type="text"
          value={pdf.name}
          readOnly={isReadOnly}
          onChange={(e) => onChange(e, pdf.id)}
        />
        <a
          href={pdf.file}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.viewPdfLink}
        >
          <Image src="/document-view.svg" width="22" height="22" alt="View PDF" />
        </a>
        <button
          className={styles.askBtn}
          disabled={isReadOnly || !isPdfFile}
          onClick={() => setShowQA(!showQA)}
        >
          {!isPdfFile ? 'Read Only' : (showQA ? 'Close' : 'Ask')}
        </button>
        <button
          className={styles.deleteBtn}
          disabled={isReadOnly}
          onClick={() => onDelete(pdf.id)}
        >
          <Image src="/delete-outline.svg" width="24" height="24" alt="Delete" />
        </button>
      </div>

      {/* Q&A Section - only visible when showQA is true */}
      {showQA && (
        <div className={styles.qaSection}>
          <form onSubmit={handleAskQuestion} className={styles.qaForm}>
            <input
              type="text"
              className={styles.qaInput}
              placeholder="Ask a question about this PDF..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={isLoading}
            />
            <button
              type="submit"
              className={styles.qaSubmitBtn}
              disabled={isLoading}
            >
              {isLoading ? 'Asking...' : 'Ask'}
            </button>
          </form>

          {isLoading && (
            <div className={styles.loading}>Getting answer from AI...</div>
          )}

          {answer && !isLoading && (
            <div className={styles.answerSection}>
              <strong>Answer:</strong>
              <p className={styles.answerText}>{answer}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
