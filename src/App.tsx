import React, { useState, useCallback } from 'react';
import { 
  ThemeProvider, 
  createTheme, 
  CssBaseline, 
  Box, 
  AppBar, 
  Toolbar, 
  Typography,
  Paper,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider
} from '@mui/material';
import { 
  CloudUpload as CloudUploadIcon, 
  Delete as DeleteIcon,
  PanTool as PanToolIcon,
  ContentCopy as ContentCopyIcon,
  ClearAll as ClearAllIcon,
  PictureAsPdf as PdfIcon,
  Print as PrintIcon,
  PictureAsPdf as SavePdfIcon
} from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';
import { PDFDocument, PDFPage, degrees, rgb } from 'pdf-lib';
import InfoIcon from '@mui/icons-material/Info';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import './print.css';

// Create modern Black/White theme with light green accents
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1976d2', // Pleasant blue
      light: '#63a4ff',
      dark: '#004ba0',
      contrastText: '#fff',
    },
    secondary: {
      main: '#90caf9', // Light blue accent
      light: '#e3f2fd',
      dark: '#42a5f5',
      contrastText: '#fff',
    },
    background: {
      default: '#2046cb', // Set page background to match top bar
      paper: '#ffffff',
    },
    text: {
      primary: '#0d223a', // Deep blue text
      secondary: '#1976d2',
    },
  },
  shape: {
    borderRadius: 6, // Slightly more rounded
  },
  components: {
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: '#2046cb', // Custom blue for AppBar
          color: '#fff',
          boxShadow: '0 2px 10px rgba(32, 70, 203, 0.08)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
        },
      },
    },
  },
});

// Define types
export type PaperSize = 'A4' | 'Letter';

export type LayoutMode = 2 | 4 | 8;

export type Quadrant = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'top' | 'bottom' | 'upperTopLeft' | 'upperTopRight' | 'lowerTopLeft' | 'lowerTopRight' | 'upperBottomLeft' | 'upperBottomRight' | 'lowerBottomLeft' | 'lowerBottomRight';

export interface PDFFile {
  file: File;
  url: string;
}

// Simple PDF Viewer using iframe
const SimplePDFViewer: React.FC<{ file: File; width?: number | string; height?: number | string }> = ({ 
  file 
}) => {
  const [pdfUrl, setPdfUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    const url = URL.createObjectURL(file);
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!pdfUrl) return <div>Loading...</div>;

  return (
    <iframe
      src={pdfUrl}
      width="100%"
      height="100%"
      style={{ border: 'none', borderRadius: '4px' }}
      title="PDF Preview"
    />
  );
};

const getPageRotation = (srcPage: PDFPage) => {
  const own = ((srcPage.getRotation().angle % 360) + 360) % 360;
  const { width, height } = srcPage.getSize();
  const isLandscape = own % 180 === 0 ? width > height : height > width;
  return { own, turn: isLandscape ? 0 : 90 };
};

const RotatedPDFViewer: React.FC<{ file: File }> = ({ file }) => {
  const [turn, setTurn] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    const loadRotation = async () => {
      try {
        const srcDoc = await PDFDocument.load(await file.arrayBuffer());
        const [srcPage] = srcDoc.getPages();
        if (active) setTurn(getPageRotation(srcPage).turn);
      } catch {
        if (active) setTurn(90);
      }
    };
    loadRotation();
    return () => {
      active = false;
    };
  }, [file]);

  if (turn === null) return <div>Loading...</div>;

  return (
    <Box sx={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', containerType: 'size' }}>
      <Box sx={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        width: turn === 90 ? '100cqh' : '100cqw',
        height: turn === 90 ? '100cqw' : '100cqh',
        transform: `translate(-50%, -50%) rotate(${turn}deg)`
      }}>
        <SimplePDFViewer file={file} />
      </Box>
    </Box>
  );
};

// PDF Quadrant Component
const PDFQuadrant: React.FC<{
  quadrant: Quadrant;
  pdfFile: PDFFile | null;
  onPDFUpload: (quadrant: Quadrant, file: File) => void;
  onPDFRemove: (quadrant: Quadrant) => void;
  onPDFCopy: (source: Quadrant, target: Quadrant) => void;
  isCopying: boolean;
  onCopyingChange: (isCopying: boolean) => void;
  copyTarget: Quadrant | null;
  onCopyTargetChange: (quadrant: Quadrant | null) => void;
  height: string;
  title: string;
}> = ({ quadrant, pdfFile, onPDFUpload, onPDFRemove, onPDFCopy, isCopying, onCopyingChange, copyTarget, onCopyTargetChange, height, title }) => {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file && file.type === 'application/pdf') {
      onPDFUpload(quadrant, file);
    }
  }, [onPDFUpload, quadrant]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      onPDFUpload(quadrant, file);
    }
    event.target.value = '';
  };

  const getCopyTarget = (event: React.PointerEvent) => {
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-quadrant]');
    const target = element?.getAttribute('data-quadrant') as Quadrant | null | undefined;
    return target && target !== quadrant ? target : null;
  };

  const handleCopyStart = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    onCopyingChange(true);
  };

  const handleCopyMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!isCopying) return;
    if (event.clientY > window.innerHeight - 60) window.scrollBy(0, 20);
    if (event.clientY < 60) window.scrollBy(0, -20);
    onCopyTargetChange(getCopyTarget(event));
  };

  const handleCopyEnd = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!isCopying) return;
    const target = getCopyTarget(event);
    if (target) onPDFCopy(quadrant, target);
    handleCopyCancel();
  };

  const handleCopyCancel = () => {
    onCopyingChange(false);
    onCopyTargetChange(null);
  };

  return (
    <Paper 
      elevation={2}
      data-quadrant={quadrant}
      sx={{ 
        height, 
        display: 'flex', 
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 1,
        background: '#FFFFFF',
        border: '1px solid #E0E0E0',
        transition: 'all 0.2s ease',
        '&:hover': {
          transform: 'translateY(-1px)',
          boxShadow: '0 4px 15px rgba(0, 0, 0, 0.1)',
        },
        '@media print': {
          boxShadow: 'none',
          border: 'none',
          borderRadius: 0,
          transform: 'none',
        }
      }}
    >
      {copyTarget === quadrant && (
        <Box sx={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          border: '3px dashed #2046cb',
          borderRadius: 1,
          backgroundColor: 'rgba(32, 70, 203, 0.2)',
          pointerEvents: 'none'
        }} />
      )}
      {/* Content Area */}
      <Box sx={{ flex: 1, position: 'relative' }}>
        {!pdfFile ? (
          // Upload Area
          <Box sx={{ height: '100%', position: 'relative' }}>
            <input
              type="file"
              accept=".pdf"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
              id={`file-input-${quadrant}`}
            />
            <Box
              {...getRootProps()}
              sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                border: isDragActive ? '2px dashed #000000' : '2px dashed #CCCCCC',
                borderRadius: 1,
                backgroundColor: isDragActive ? 'rgba(0, 0, 0, 0.05)' : 'rgba(248, 249, 250, 0.8)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                '&:hover': {
                  borderColor: '#000000',
                  backgroundColor: 'rgba(0, 0, 0, 0.02)',
                },
                '@media print': {
                  display: 'none'
                }
              }}
            >
              <input {...getInputProps()} />
              <PdfIcon sx={{ 
                fontSize: 48, 
                color: isDragActive ? '#000000' : '#CCCCCC', 
                mb: 2,
                transition: 'all 0.2s ease' 
              }} />
              <Typography variant="body1" align="center" sx={{ 
                mb: 2,
                color: isDragActive ? '#000000' : 'text.secondary',
                fontWeight: 500,
                transition: 'all 0.2s ease'
              }}>
                {isDragActive ? 'Drop PDF here' : 'Drag & drop PDF here'}
              </Typography>
              <Button
                variant="contained"
                startIcon={<CloudUploadIcon />}
                size="medium"                sx={{
                  borderRadius: 1,
                  textTransform: 'none',
                  fontWeight: 600,
                  px: 3,
                  py: 1.5,
                  background: '#2046cb', // Changed to match background blue
                  color: '#FFFFFF',
                  '&:hover': {
                    background: '#1a3ba3', // Slightly darker blue for hover
                  },
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  document.getElementById(`file-input-${quadrant}`)?.click();
                }}
              >
                Choose File
              </Button>
            </Box>
          </Box>
        ) : (
          // PDF Preview
          <Box sx={{ 
            height: '100%', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            overflow: 'hidden',
            position: 'relative'
          }}>
            <SimplePDFViewer 
              file={pdfFile.file}
              width={Math.min(window.innerWidth * 0.35, 350)}
              height={300}
            />
          </Box>
        )}
      </Box>

      {/* Title at Bottom */}
      <Box sx={{ 
        p: 1.5, 
        background: '#F5F5F5',
        borderTop: '1px solid #E0E0E0',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        '@media print': {
          display: 'none'
        }
      }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#000000' }}>
            {title}
          </Typography>
          {pdfFile && (
            <Typography variant="caption" sx={{ 
              color: '#666666',
              display: 'block',
              fontSize: '0.7rem'
            }}>
              {pdfFile.file.name}
            </Typography>
          )}
        </Box>
        {pdfFile && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button 
              size="small" 
              aria-label="drag to copy to another quadrant"
              onPointerDown={handleCopyStart}
              onPointerMove={handleCopyMove}
              onPointerUp={handleCopyEnd}
              onPointerCancel={handleCopyCancel}
              sx={{ 
                color: '#FFFFFF',
                backgroundColor: '#2046cb',
                border: '1px solid #2046cb',
                minWidth: 'auto',
                p: 0.5,
                cursor: isCopying ? 'grabbing' : 'grab',
                touchAction: 'none',
                '&:hover': {
                  color: '#FFFFFF',
                  borderColor: '#1a3ba3',
                  backgroundColor: '#1a3ba3'
                }
              }}
            >
              <PanToolIcon fontSize="small" />
            </Button>
            <Button 
              size="small" 
              onClick={() => onPDFRemove(quadrant)}
              sx={{ 
                color: '#FFFFFF',
                backgroundColor: '#d32f2f',
                border: '1px solid #d32f2f',
                minWidth: 'auto',
                p: 0.5,
                '&:hover': {
                  color: '#FFFFFF',
                  borderColor: '#b71c1c',
                  backgroundColor: '#b71c1c'
                }
              }}
            >
              <DeleteIcon fontSize="small" />
            </Button>
          </Box>
        )}
      </Box>
    </Paper>
  );
};

// Print-only PDF grid (no UI, no empty quadrants, no titles)
const PrintOnlyPDFGrid: React.FC<{ 
  quadrantPDFs: { 
    topLeft: PDFFile | null; 
    topRight: PDFFile | null; 
    bottomLeft: PDFFile | null; 
    bottomRight: PDFFile | null; 
  }; 
  paperSize: PaperSize 
}> = ({ quadrantPDFs, paperSize }) => {
  // Only render if at least one PDF is present
  const hasPDF = Object.values(quadrantPDFs).some(Boolean);
  if (!hasPDF) return null;
  // Paper size in px for print
  const width = paperSize === 'A4' ? 794 : 816; // 210mm/8.5in at 96dpi
  const height = paperSize === 'A4' ? 1123 : 1056; // 297mm/11in at 96dpi
  const quadrantStyle = {
    width: '50%',
    height: '50%',
    boxSizing: 'border-box',
    border: 'none',
    margin: 0,
    padding: 0,
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'stretch',
    justifyContent: 'stretch',
    background: 'white',
  } as React.CSSProperties;
  return (
    <div
      id="print-pdf-grid"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        width: width,
        height: height,
        margin: 0,
        padding: 0,
        background: 'white',
        position: 'relative',
        pageBreakAfter: 'always',
      }}
    >
      {(['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const).map((quadrant) =>
        quadrantPDFs[quadrant] ? (
          <div key={quadrant} style={quadrantStyle}>
            <iframe
              src={quadrantPDFs[quadrant]!.url}
              width="100%"
              height="100%"
              style={{ border: 'none', width: '100%', height: '100%' }}
              title={`PDF ${quadrant}`}
            />
          </div>
        ) : null
      )}
    </div>
  );
};

const SimpleApp: React.FC = () => {
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [layout, setLayout] = useState<LayoutMode>(4);
  const [isCopying, setIsCopying] = useState(false);
  const [copyTarget, setCopyTarget] = useState<Quadrant | null>(null);
  const [quadrantPDFs, setQuadrantPDFs] = useState<Record<Quadrant, PDFFile | null>>({
    topLeft: null,
    topRight: null,
    bottomLeft: null,
    bottomRight: null,
    top: null,
    bottom: null,
    upperTopLeft: null,
    upperTopRight: null,
    lowerTopLeft: null,
    lowerTopRight: null,
    upperBottomLeft: null,
    upperBottomRight: null,
    lowerBottomLeft: null,
    lowerBottomRight: null,  });
  const [isPrinting] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const handlePDFUpload = useCallback((quadrant: Quadrant, file: File) => {
    const url = URL.createObjectURL(file);
    setQuadrantPDFs(prev => ({
      ...prev,
      [quadrant]: { file, url }
    }));
  }, []);

  const handlePDFRemove = useCallback((quadrant: Quadrant) => {
    setQuadrantPDFs(prev => {
      if (prev[quadrant]) {
        URL.revokeObjectURL(prev[quadrant]!.url);
      }
      return {
        ...prev,
        [quadrant]: null
      };
    });
  }, []);

  const handlePDFCopy = (source: Quadrant, target: Quadrant) => {
    const pdfFile = quadrantPDFs[source];
    if (!pdfFile) return;
    handlePDFRemove(target);
    handlePDFUpload(target, pdfFile.file);
  };

  const activeQuadrants: Quadrant[] = layout === 2
    ? ['top', 'bottom']
    : layout === 8
    ? ['upperTopLeft', 'upperTopRight', 'lowerTopLeft', 'lowerTopRight', 'upperBottomLeft', 'upperBottomRight', 'lowerBottomLeft', 'lowerBottomRight']
    : ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'];

  const handleClearAll = () => {
    activeQuadrants.forEach(quadrant => handlePDFRemove(quadrant));
  };

  const handleFillAll = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      handleClearAll();
      activeQuadrants.forEach(quadrant => handlePDFUpload(quadrant, file));
    }
    event.target.value = '';
  };

  const handlePrint = async () => {
    const pdfDoc = await PDFDocument.create();
    const pageWidth = paperSize === 'A4' ? 595 : 612;
    const pageHeight = paperSize === 'A4' ? 842 : 792;
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    const quadrants = layout === 8 ? activeQuadrants.map((_, index) => ({
      x: (index % 2) * pageWidth / 2,
      y: (3 - Math.floor(index / 2)) * pageHeight / 4,
      w: pageWidth / 2,
      h: pageHeight / 4,
    })) : layout === 2 ? [
      { x: 0, y: pageHeight / 2, w: pageWidth, h: pageHeight / 2 },
      { x: 0, y: 0, w: pageWidth, h: pageHeight / 2 },
    ] : [
      { x: 0, y: pageHeight / 2, w: pageWidth / 2, h: pageHeight / 2 },
      { x: pageWidth / 2, y: pageHeight / 2, w: pageWidth / 2, h: pageHeight / 2 },
      { x: 0, y: 0, w: pageWidth / 2, h: pageHeight / 2 },
      { x: pageWidth / 2, y: 0, w: pageWidth / 2, h: pageHeight / 2 },
    ];
    for (let i = 0; i < activeQuadrants.length; i++) {
      const key = activeQuadrants[i];
      const pdfFile = quadrantPDFs[key];
      const q = quadrants[i];
      // Draw white background for each quadrant
      page.drawRectangle({ x: q.x, y: q.y, width: q.w, height: q.h, color: rgb(1, 1, 1) });
      if (pdfFile) {
        const bytes = await pdfFile.file.arrayBuffer();
        const srcDoc = await PDFDocument.load(bytes);
        const [srcPage] = await srcDoc.getPages();
        const embeddedPage = await pdfDoc.embedPage(srcPage);
        const { own, turn } = getPageRotation(srcPage);
        const rotation = layout === 4 ? 0 : (own + turn) % 360;
        const isSideways = rotation % 180 !== 0;
        const srcWidth = isSideways ? embeddedPage.height : embeddedPage.width;
        const srcHeight = isSideways ? embeddedPage.width : embeddedPage.height;
        // Fit to quadrant (contain, no crop, no stretch)
        const scale = Math.min(q.w / srcWidth, q.h / srcHeight); // contain, never crop
        const drawWidth = srcWidth * scale;
        const drawHeight = srcHeight * scale;
        const offsetX = q.x + (q.w - drawWidth) / 2;
        const offsetY = q.y + (q.h - drawHeight) / 2;
        const originX = rotation === 180 || rotation === 270 ? offsetX + drawWidth : offsetX;
        const originY = rotation === 90 || rotation === 180 ? offsetY + drawHeight : offsetY;
        page.drawPage(embeddedPage, { x: originX, y: originY, xScale: scale, yScale: scale, rotate: degrees(-rotation) });
      }
      // If no PDF, do nothing: quadrant remains white
    }
    const mergedBytes = await pdfDoc.save();
    const blob = new Blob([mergedBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    // Open in new window and trigger print
    const printWindow = window.open(url);
    if (printWindow) {
      printWindow.onload = () => {
        printWindow.focus();
        printWindow.print();
      };
    } else {
      window.location.href = url;
    }
  };

  const handleSaveAsPDF = async () => {
    const pdfDoc = await PDFDocument.create();
    const pageWidth = paperSize === 'A4' ? 595 : 612;
    const pageHeight = paperSize === 'A4' ? 842 : 792;
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    // Quadrant layout: [0]=topLeft, [1]=topRight, [2]=bottomLeft, [3]=bottomRight
    const quadrants = layout === 8 ? activeQuadrants.map((_, index) => ({
      x: (index % 2) * pageWidth / 2,
      y: (3 - Math.floor(index / 2)) * pageHeight / 4,
      w: pageWidth / 2,
      h: pageHeight / 4,
    })) : layout === 2 ? [
      { x: 0, y: pageHeight / 2, w: pageWidth, h: pageHeight / 2 },
      { x: 0, y: 0, w: pageWidth, h: pageHeight / 2 },
    ] : [
      { x: 0, y: pageHeight / 2, w: pageWidth / 2, h: pageHeight / 2 },
      { x: pageWidth / 2, y: pageHeight / 2, w: pageWidth / 2, h: pageHeight / 2 },
      { x: 0, y: 0, w: pageWidth / 2, h: pageHeight / 2 },
      { x: pageWidth / 2, y: 0, w: pageWidth / 2, h: pageHeight / 2 },
    ];
    for (let i = 0; i < activeQuadrants.length; i++) {
      const key = activeQuadrants[i];
      const pdfFile = quadrantPDFs[key];
      const q = quadrants[i];
      // Draw white background for each quadrant
      page.drawRectangle({ x: q.x, y: q.y, width: q.w, height: q.h, color: rgb(1, 1, 1) });
      if (pdfFile) {
        const bytes = await pdfFile.file.arrayBuffer();
        const srcDoc = await PDFDocument.load(bytes);
        const [srcPage] = await srcDoc.getPages();
        const embeddedPage = await pdfDoc.embedPage(srcPage);
        const { own, turn } = getPageRotation(srcPage);
        const rotation = layout === 4 ? 0 : (own + turn) % 360;
        const isSideways = rotation % 180 !== 0;
        const srcWidth = isSideways ? embeddedPage.height : embeddedPage.width;
        const srcHeight = isSideways ? embeddedPage.width : embeddedPage.height;
        // Fit to quadrant (contain, no crop, no stretch)
        const scale = Math.min(q.w / srcWidth, q.h / srcHeight); // contain, never crop
        const drawWidth = srcWidth * scale;
        const drawHeight = srcHeight * scale;
        const offsetX = q.x + (q.w - drawWidth) / 2;
        const offsetY = q.y + (q.h - drawHeight) / 2;
        const originX = rotation === 180 || rotation === 270 ? offsetX + drawWidth : offsetX;
        const originY = rotation === 90 || rotation === 180 ? offsetY + drawHeight : offsetY;
        page.drawPage(embeddedPage, { x: originX, y: originY, xScale: scale, yScale: scale, rotate: degrees(-rotation) });
      }
      // If no PDF, do nothing: quadrant remains white
    }
    const mergedBytes = await pdfDoc.save();
    const blob = new Blob([mergedBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `papersaver.pp-${paperSize.toLowerCase()}-${Date.now()}.pdf`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  };
  const pdfCount = activeQuadrants.filter(quadrant => quadrantPDFs[quadrant] !== null).length;
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {/* Global styles to ensure scrolling works */}
      <style>
        {`
          html, body {
            overflow-y: auto !important;
            overflow-x: hidden !important;
            height: auto !important;
          }
          #root {
            min-height: 100vh;
            height: auto;
          }
          iframe {
            pointer-events: ${isCopying ? 'none' : 'auto'};
          }
          ${layout === 8 ? 'body { overflow: clip visible !important; }' : ''}
        `}
      </style>
      <Box sx={{ 
        display: 'flex', 
        minHeight: 'calc(var(--vh, 1vh) * 100)', 
        width: '100vw', 
        bgcolor: 'background.default', 
        flexDirection: 'column',
        overflow: 'unset' // Ensure this container doesn't block scrolling
      }}>
        {/* AppBar at the top */}
        <AppBar position="static" elevation={0} sx={{ zIndex: 1201 }}>
          <Toolbar sx={{ justifyContent: 'space-between', '@media (min-width: 1536px)': { pr: '380px' } }}>
            <Typography variant="h6" component="div" sx={{ fontWeight: 700, color: 'primary.contrastText' }}>
              📄 PaperSaver.pp
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{ display: 'flex', gap: 1 }}>
                {([2, 4, 8] as const).map((mode) => (
                  <Button
                    key={mode}
                    variant={layout === mode ? 'contained' : 'outlined'}
                    color="secondary"
                    onClick={() => setLayout(mode)}
                    aria-label={`${mode} PDFs per page`}
                    aria-pressed={layout === mode}
                    sx={{ borderRadius: 1, minWidth: 48, py: 1.5, fontWeight: 600, textTransform: 'none', borderColor: '#FFFFFF', background: layout === mode ? 'secondary.main' : 'transparent', color: layout === mode ? 'primary.main' : '#FFFFFF', '&:hover': { borderColor: '#FFFFFF', background: layout === mode ? '#63a4ff' : 'rgba(255, 255, 255, 0.1)' } }}
                  >
                    {mode}
                  </Button>
                ))}
              </Box>
              <input
                type="file"
                accept=".pdf"
                onChange={handleFillAll}
                style={{ display: 'none' }}
                id="file-input-fill-all"
              />
              <Button
                variant="outlined"
                startIcon={<ContentCopyIcon />}
                onClick={() => document.getElementById('file-input-fill-all')?.click()}
                sx={{ borderRadius: 1, px: 2, py: 1.5, fontWeight: 600, textTransform: 'none', whiteSpace: 'nowrap', borderColor: '#FFFFFF', color: '#FFFFFF', '&:hover': { borderColor: '#FFFFFF', backgroundColor: 'rgba(255, 255, 255, 0.1)' } }}
              >
                Fill all
              </Button>
              <Button
                variant="outlined"
                startIcon={<ClearAllIcon />}
                onClick={handleClearAll}
                disabled={pdfCount === 0}
                sx={{ borderRadius: 1, px: 2, py: 1.5, fontWeight: 600, textTransform: 'none', whiteSpace: 'nowrap', borderColor: pdfCount === 0 ? '#CCCCCC' : '#FFFFFF', color: '#FFFFFF', '&:hover': { borderColor: '#FFFFFF', backgroundColor: 'rgba(255, 255, 255, 0.1)' } }}
              >
                Clear all
              </Button>
              <FormControl variant="outlined" size="small" sx={{ minWidth: 140, mr: 2, '& .MuiOutlinedInput-root': { color: 'white', borderRadius: 1, '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.5)' }, '&:hover fieldset': { borderColor: 'rgba(255, 255, 255, 0.8)' }, '&.Mui-focused fieldset': { borderColor: 'white', borderWidth: 2 } }, '& .MuiInputLabel-root': { color: 'rgba(255, 255, 255, 0.8)', fontWeight: 500, '&.Mui-focused': { color: 'white' } }, '& .MuiSelect-icon': { color: 'white' } }}>
                <InputLabel>Paper Size</InputLabel>
                <Select
                  value={paperSize}
                  label="Paper Size"
                  onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                >
                  <MenuItem value="A4">A4 (210 × 297 mm)</MenuItem>
                  <MenuItem value="Letter">Letter (8.5 × 11 in)</MenuItem>
                </Select>
              </FormControl>
              <Button
                variant="contained"
                color="secondary"
                startIcon={<PrintIcon />}
                onClick={handlePrint}
                disabled={pdfCount === 0}
                sx={{ borderRadius: 1, px: 3, py: 1.5, fontWeight: 600, textTransform: 'none', background: pdfCount === 0 ? '#CCCCCC' : 'secondary.main', color: pdfCount === 0 ? '#666666' : 'primary.main', '&:hover': { background: pdfCount === 0 ? '#CCCCCC' : '#63a4ff' }, mr: 1 }}
              >
                Print {pdfCount > 0 && `(${pdfCount})`}
              </Button>              <Button
                variant="outlined"
                startIcon={<SavePdfIcon />}
                onClick={handleSaveAsPDF}
                disabled={pdfCount === 0}
                sx={{ borderRadius: 1, px: 3, py: 1.5, fontWeight: 600, textTransform: 'none', borderColor: pdfCount === 0 ? '#CCCCCC' : '#FFFFFF', color: '#FFFFFF', '&:hover': { borderColor: '#FFFFFF', backgroundColor: 'rgba(255, 255, 255, 0.1)' } }}
              >
                Save as PDF
              </Button>
              <IconButton
                color="inherit"
                aria-label="about"
                onClick={() => setAboutOpen(true)}
                sx={{ '@media (min-width: 1536px)': { position: 'absolute', top: '50%', right: 24, transform: 'translateY(-50%)' } }}
              >
                <InfoIcon />
              </IconButton>
            </Box>
          </Toolbar>
        </AppBar>

        <Dialog open={aboutOpen} onClose={() => setAboutOpen(false)}>
          <DialogContent>
            <Typography variant="body1">
              fork of "PaperSave(r?)" by jomon003
            </Typography>
            <a href="https://github.com/jomon003/PaperSaver" target="_blank" rel="noopener noreferrer">
              https://github.com/jomon003/PaperSaver
            </a>
          </DialogContent>
        </Dialog>

        {/* Main Content Area: Responsive layout */}
        <Box sx={{ 
          display: 'flex', 
          flex: 1, 
          width: '100vw', 
          flexDirection: { xs: 'column', md: 'row' },
          mt: 2, 
          mb: 2,
          gap: { xs: 2, md: 0 },
          minHeight: 0,
          overflow: layout === 8 ? 'visible' : 'auto'
        }}>
          {layout === 8 ? (
            <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, columnGap: 6, rowGap: 2, p: 2, minWidth: 0 }}>
              {activeQuadrants.map((quadrant) => (
                <PDFQuadrant
                  key={quadrant}
                  quadrant={quadrant}
                  pdfFile={quadrantPDFs[quadrant]}
                  onPDFUpload={handlePDFUpload}
                  onPDFRemove={handlePDFRemove}
                  onPDFCopy={handlePDFCopy}
                  isCopying={isCopying}
                  onCopyingChange={setIsCopying}
                  copyTarget={copyTarget}
                  onCopyTargetChange={setCopyTarget}
                  height="max(300px, calc(var(--vh, 1vh) * 40))"
                  title={quadrant.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                />
              ))}
            </Box>
          ) : layout === 2 ? (
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, p: 2, minWidth: 0 }}>
              <PDFQuadrant
                quadrant="top"
                pdfFile={quadrantPDFs.top}
                onPDFUpload={handlePDFUpload}
                onPDFRemove={handlePDFRemove}
                onPDFCopy={handlePDFCopy}
                isCopying={isCopying}
                onCopyingChange={setIsCopying}
                copyTarget={copyTarget}
                onCopyTargetChange={setCopyTarget}
                height="calc(50% - 8px)"
                title="Top"
              />
              <PDFQuadrant
                quadrant="bottom"
                pdfFile={quadrantPDFs.bottom}
                onPDFUpload={handlePDFUpload}
                onPDFRemove={handlePDFRemove}
                onPDFCopy={handlePDFCopy}
                isCopying={isCopying}
                onCopyingChange={setIsCopying}
                copyTarget={copyTarget}
                onCopyTargetChange={setCopyTarget}
                height="calc(50% - 8px)"
                title="Bottom"
              />
            </Box>
          ) : (
            <>
              {/* Left column: topLeft, bottomLeft */}
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, p: 2, minWidth: 0 }}>
                <PDFQuadrant
                  quadrant="topLeft"
                  pdfFile={quadrantPDFs.topLeft}
                  onPDFUpload={handlePDFUpload}
                  onPDFRemove={handlePDFRemove}
                  onPDFCopy={handlePDFCopy}
                  isCopying={isCopying}
                  onCopyingChange={setIsCopying}
                  copyTarget={copyTarget}
                  onCopyTargetChange={setCopyTarget}
                  height="calc(50% - 8px)"
                  title="Top Left"
                />
                <PDFQuadrant
                  quadrant="bottomLeft"
                  pdfFile={quadrantPDFs.bottomLeft}
                  onPDFUpload={handlePDFUpload}
                  onPDFRemove={handlePDFRemove}
                  onPDFCopy={handlePDFCopy}
                  isCopying={isCopying}
                  onCopyingChange={setIsCopying}
                  copyTarget={copyTarget}
                  onCopyTargetChange={setCopyTarget}
                  height="calc(50% - 8px)"
                  title="Bottom Left"
                />
              </Box>
              {/* Center column: topRight, bottomRight */}
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, p: 2, minWidth: 0 }}>
                <PDFQuadrant
                  quadrant="topRight"
                  pdfFile={quadrantPDFs.topRight}
                  onPDFUpload={handlePDFUpload}
                  onPDFRemove={handlePDFRemove}
                  onPDFCopy={handlePDFCopy}
                  isCopying={isCopying}
                  onCopyingChange={setIsCopying}
                  copyTarget={copyTarget}
                  onCopyTargetChange={setCopyTarget}
                  height="calc(50% - 8px)"
                  title="Top Right"
                />
                <PDFQuadrant
                  quadrant="bottomRight"
                  pdfFile={quadrantPDFs.bottomRight}
                  onPDFUpload={handlePDFUpload}
                  onPDFRemove={handlePDFRemove}
                  onPDFCopy={handlePDFCopy}
                  isCopying={isCopying}
                  onCopyingChange={setIsCopying}
                  copyTarget={copyTarget}
                  onCopyTargetChange={setCopyTarget}
                  height="calc(50% - 8px)"
                  title="Bottom Right"
                />
              </Box>
            </>
          )}
          {/* Right column: Preview panel */}
          <Paper elevation={3} sx={{ 
            width: { xs: '100%', md: 340 }, 
            minWidth: { xs: 0, md: 280 }, 
            maxWidth: { xs: '100%', md: 400 }, 
            bgcolor: 'background.paper', 
            borderLeft: { md: '2px solid #e3f2fd' }, 
            height: layout === 8 ? { xs: 'auto', md: 'calc(var(--vh, 1vh) * 85)' } : 'auto', 
            position: layout === 8 ? { xs: 'static', md: 'sticky' } : 'static',
            top: 16,
            maxHeight: { xs: 'calc(var(--vh, 1vh) * 70)', md: 'calc(var(--vh, 1vh) * 85)' },
            minHeight: { xs: 400, md: 500 },
            p: 2, 
            display: 'flex', 
            flexDirection: 'column', 
            borderRadius: 4, 
            boxShadow: 3, 
            mt: { xs: 0, md: 2 },
            mr: { xs: 0, md: 3 },
            mb: { xs: 2, md: 0 },
            overflow: 'auto'
          }}>
            <Box>
              <Typography variant="h6" gutterBottom sx={{ color: 'primary.main', fontWeight: 700 }}>
                Print Preview
              </Typography>
              <Divider />
            </Box>
            {/* Preview Area - vertically centered */}
            <Box sx={{ 
              flex: 1, 
              display: 'flex', 
              flexDirection: 'column', 
              justifyContent: 'center', 
              alignItems: 'center', 
              minHeight: 0,
              py: 2
            }}>
              <Paper elevation={2} sx={{ 
                width: '100%', 
                maxWidth: 280,
                height: 'auto',
                aspectRatio: paperSize === 'A4' ? '210/297' : '8.5/11',
                maxHeight: 'calc(100% - 40px)',
                bgcolor: 'white', 
                border: '1px solid #E0E0E0', 
                position: 'relative', 
                overflow: 'hidden', 
                borderRadius: 3, 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center' 
              }}>
                <Box sx={{ 
                  display: 'grid', 
                  gridTemplateColumns: layout === 2 ? '1fr' : '1fr 1fr', 
                  gridTemplateRows: layout === 8 ? 'repeat(4, 1fr)' : '1fr 1fr', 
                  gap: '1px', 
                  height: '90%', 
                  width: '90%', 
                  bgcolor: '#f5faff', 
                  margin: 'auto' 
                }}>
                  {activeQuadrants.map((quadrant, index) => (
                    <Box key={index} sx={{ 
                      bgcolor: 'white', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      border: '0.5px solid #E0E0E0', 
                      overflow: 'hidden' 
                    }}>                      {quadrantPDFs[quadrant] ? (
                        layout !== 4 ? (
                          <RotatedPDFViewer file={quadrantPDFs[quadrant]!.file} />
                        ) : (
                          <SimplePDFViewer
                            file={quadrantPDFs[quadrant]!.file}
                            width="100%"
                            height="100%"
                          />
                        )
                      ) : (
                        <Typography variant="caption" color="primary.main" sx={{ fontWeight: 500, textAlign: 'center', fontSize: { xs: '0.6rem', sm: '0.75rem' } }}>
                          {quadrant.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Box>
              </Paper>
            </Box>
            {/* Info text always at the bottom */}
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="primary.main" display="block">
                This preview shows how your PDFs will be arranged when printed.
              </Typography>
              <Typography variant="caption" color="primary.main" display="block" sx={{ mt: 1 }}>
                Paper: {paperSize} {paperSize === 'A4' ? '(210×297mm)' : '(8.5×11in)'}
              </Typography>
            </Box>
          </Paper>
        </Box>
      </Box>      {/* Print-only PDF grid (rendered only during print) */}
      {isPrinting && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'white',
          zIndex: 9999,
          display: 'block'
        }}>
          <PrintOnlyPDFGrid quadrantPDFs={quadrantPDFs} paperSize={paperSize} />
        </div>
      )}
    </ThemeProvider>
  );
};

export default SimpleApp;
