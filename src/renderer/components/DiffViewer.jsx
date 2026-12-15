import React, { useEffect, useRef } from 'react';
import * as Diff2Html from 'diff2html';

const DiffViewer = ({ diffText }) => {
  const containerRef = useRef(null);

  useEffect(() => {
    if (diffText && containerRef.current) {
      const diffJson = Diff2Html.parse(diffText);
      const html = Diff2Html.html(diffJson, {
        drawFileList: true,
        matching: 'lines',
        outputFormat: 'line-by-line',
      });
      containerRef.current.innerHTML = html;
    }
  }, [diffText]);

  return (
    <div className="diff-viewer">
      <div ref={containerRef} className="diff-container" />
      <style jsx>{`
        .diff-container {
          font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', monospace;
          font-size: 12px;
        }
        .d2h-file-header {
          background-color: #374151;
          border: 1px solid #4b5563;
        }
        .d2h-file-name {
          color: #f3f4f6;
        }
        .d2h-code-line {
          background-color: #1f2937;
        }
        .d2h-code-line-ctn {
          background-color: #111827;
        }
        .d2h-ins {
          background-color: #065f46;
        }
        .d2h-del {
          background-color: #7f1d1d;
        }
        .d2h-code-linenumber {
          color: #6b7280;
        }
      `}</style>
    </div>
  );
};

export default DiffViewer;