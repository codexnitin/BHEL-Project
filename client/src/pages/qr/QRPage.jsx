import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  QrCode,
  Camera,
  CameraOff,
  Upload,
  Printer,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Search,
  RefreshCw,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Html5Qrcode } from 'html5-qrcode';
import { materialsService } from '../../services/api';
import toast from 'react-hot-toast';

export default function QRPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState('generate');
  const [materials, setMaterials] = useState([]);
  const [selected, setSelected] = useState('');
  const [selectedMat, setSelectedMat] = useState(null);

  const [scanResult, setScanResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [manualCode, setManualCode] = useState('');

  const html5QrRef = useRef(null);
  const fileInputRef = useRef(null);
  const readerId = 'smimp-qr-reader';

  useEffect(() => {
    materialsService
      .getAll({ limit: 200 })
      .then(({ data }) => {
        const list = data.data || [];
        setMaterials(list);
        const matId = searchParams.get('material');
        if (matId) {
          const mat = list.find((m) => m.id === matId);
          if (mat) {
            setSelected(mat.id);
            setSelectedMat(mat);
          }
        }
      })
      .catch(() => {});
  }, [searchParams]);

  useEffect(() => {
    if (selected) {
      setSelectedMat(materials.find((m) => m.id === selected) || null);
    } else {
      setSelectedMat(null);
    }
  }, [selected, materials]);

  const stopScanner = useCallback(async () => {
    const instance = html5QrRef.current;
    html5QrRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        await instance.clear();
      } catch {
        // Ignore cleanup errors if stream already ended
      }
    }
    setScanning(false);
    setStarting(false);
  }, []);

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, [stopScanner]);

  const handleDecoded = useCallback(
    async (decodedText) => {
      await stopScanner();
      try {
        const data = JSON.parse(decodedText);
        if (data && (data.id || data.material_id)) {
          setScanResult(data);
          toast.success(`Scanned ${data.material_id || data.name || 'material'}`);
          return;
        }
      } catch {
        // Fall through to ID / SKU lookup
      }

      const trimmed = String(decodedText || '').trim();
      const matched = materials.find(
        (m) =>
          m.material_id?.toLowerCase() === trimmed.toLowerCase() ||
          m.sku?.toLowerCase() === trimmed.toLowerCase() ||
          m.barcode?.toLowerCase() === trimmed.toLowerCase() ||
          m.id === trimmed
      );

      if (matched) {
        setScanResult({
          id: matched.id,
          material_id: matched.material_id,
          name: matched.name,
          sku: matched.sku,
          status: matched.status,
          location: matched.warehouse_name,
        });
        toast.success(`Matched ${matched.material_id}`);
      } else {
        setScanResult({ raw: trimmed });
        toast('Scanned code is not linked to a SMIMP material');
      }
    },
    [materials, stopScanner]
  );

  const startScanner = useCallback(
    async (overrideCameraId) => {
      setCameraError('');
      setScanResult(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Camera API is unavailable in this browser context. Open SMIMP on http://localhost:5173 (or HTTPS), or use Upload QR Image below.'
        );
        return;
      }

      setStarting(true);
      try {
        // Stop any existing stream first
        await stopScanner();
        setStarting(true);

        // Enumerate cameras (also triggers device permission metadata in browsers)
        let available = [];
        try {
          available = await Html5Qrcode.getCameras();
          setCameras(available);
        } catch {
          // Proceed with facingMode fallback even if enumerate fails
        }

        const chosenId =
          overrideCameraId ||
          selectedCameraId ||
          available.find((c) => /back|rear|environment/i.test(c.label))?.id ||
          available[0]?.id;

        if (chosenId) setSelectedCameraId(chosenId);

        const qr = new Html5Qrcode(readerId);
        html5QrRef.current = qr;

        const cameraConfig = chosenId || { facingMode: 'environment' };
        await qr.start(
          cameraConfig,
          { fps: 10, qrbox: { width: 240, height: 240 }, aspectRatio: 1.333 },
          (decodedText) => {
            handleDecoded(decodedText);
          },
          () => {
            // Ignore per-frame decode misses
          }
        );

        setScanning(true);
        toast.success('Camera scanner active');
      } catch (err) {
        html5QrRef.current = null;
        setScanning(false);
        const msg = String(err?.message || err || '');
        if (/NotAllowedError|Permission denied|permission/i.test(msg)) {
          setCameraError(
            'Camera permission was denied. Click the camera/lock icon in your browser address bar, allow Camera access, and click Start Camera again.'
          );
        } else if (/NotFoundError|no camera|Requested device not found/i.test(msg)) {
          setCameraError(
            'No camera was detected on this device. You can upload a QR image or enter a Material ID/SKU manually below.'
          );
        } else if (/NotReadableError|in use/i.test(msg)) {
          setCameraError('Your camera is currently being used by another app or tab. Close it and try again.');
        } else {
          setCameraError(msg || 'Could not start camera. Try uploading a QR image instead.');
        }
      } finally {
        setStarting(false);
      }
    },
    [handleDecoded, selectedCameraId, stopScanner]
  );

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCameraError('');
    try {
      await stopScanner();
      const qr = new Html5Qrcode(readerId);
      const decoded = await qr.scanFile(file, true);
      await qr.clear();
      await handleDecoded(decoded);
    } catch {
      setCameraError('No readable QR code found in the selected image. Try a clearer, well-lit image.');
    }
  };

  const handleManualLookup = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDecoded(manualCode.trim());
    setManualCode('');
  };

  const qrData = selectedMat
    ? JSON.stringify({
        id: selectedMat.id,
        material_id: selectedMat.material_id,
        name: selectedMat.name,
        sku: selectedMat.sku,
        status: selectedMat.status,
        location: selectedMat.warehouse_name,
      })
    : '';

  const printQR = () => {
    const svg = document.getElementById('mat-qr-svg')?.outerHTML || '';
    const printWin = window.open('', '_blank', 'width=420,height=520');
    if (!printWin) {
      toast.error('Pop-up blocked — allow pop-ups to print QR labels');
      return;
    }
    printWin.document.write(`
      <html><head><title>QR Label - ${selectedMat?.material_id}</title>
      <style>body{margin:24px;font-family:Inter,Arial,sans-serif;text-align:center;color:#0f172a;}h2{font-size:17px;margin-bottom:4px;}p{font-size:12px;color:#64748b;margin:4px 0;}</style>
      </head><body>
      <h2>${selectedMat?.name}</h2>
      <p>${selectedMat?.material_id}${selectedMat?.sku ? ' · SKU: ' + selectedMat.sku : ''}</p>
      <div style="margin:18px 0;">${svg}</div>
      <p>SMIMP — Scan for live material details</p>
      </body></html>
    `);
    printWin.document.close();
    printWin.focus();
    printWin.print();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><QrCode size={22} /> QR &amp; Barcode Tracking</h1>
          <p className="page-subtitle">Generate printable material labels or scan codes live with your camera</p>
        </div>
      </div>

      <div className="tabs" style={{ maxWidth: 380, marginBottom: 18 }}>
        <button
          className={`tab-btn${tab === 'generate' ? ' active' : ''}`}
          onClick={() => {
            if (tab === 'scan') stopScanner();
            setTab('generate');
          }}
          id="tab-generate"
        >
          Generate QR
        </button>
        <button
          className={`tab-btn${tab === 'scan' ? ' active' : ''}`}
          onClick={() => setTab('scan')}
          id="tab-scan"
        >
          Scan QR / Camera
        </button>
      </div>

      {tab === 'generate' && (
        <div className="charts-grid-equal">
          <div className="card">
            <div className="card-header"><span className="card-title">Select Material</span></div>
            <div className="form-group" style={{ marginBottom: 16 }}>
              <label className="form-label">Material</label>
              <select className="form-select" value={selected} onChange={(e) => setSelected(e.target.value)} id="qr-material-select">
                <option value="">— Select a material —</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.material_id})</option>
                ))}
              </select>
            </div>

            {selectedMat && (
              <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  ['Material ID', selectedMat.material_id],
                  ['Name', selectedMat.name],
                  ['SKU', selectedMat.sku],
                  ['Stock', `${Number(selectedMat.quantity || 0).toLocaleString('en-IN')} ${selectedMat.unit || ''}`],
                  ['Status', selectedMat.status?.replace('_', ' ')],
                  ['Location', selectedMat.warehouse_name],
                ].map(([label, value]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span className="text-muted">{label}</span>
                    <span style={{ color: 'var(--text)', fontWeight: 600 }}>{value || '—'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div className="card-header" style={{ width: '100%' }}><span className="card-title">Printable QR Label</span></div>
            {selectedMat ? (
              <>
                <div style={{ background: '#ffffff', padding: 18, borderRadius: 14, boxShadow: 'var(--shadow-md)' }}>
                  <QRCodeSVG id="mat-qr-svg" value={qrData} size={210} level="H" />
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>{selectedMat.name}</div>
                  <div className="font-mono" style={{ fontSize: 12.5, color: 'var(--primary-light)', marginTop: 3 }}>{selectedMat.material_id}</div>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button className="btn btn-primary" onClick={printQR} id="print-qr-label"><Printer size={15} /> Print Label</button>
                  <button className="btn btn-secondary" onClick={() => navigate(`/materials/${selectedMat.id}`)} id="view-material-from-qr">
                    View Material <ArrowRight size={14} />
                  </button>
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--text-muted)' }}>
                <QrCode size={52} style={{ opacity: 0.25, marginBottom: 10 }} />
                <div style={{ fontSize: 13.5 }}>Select a material to generate its QR label</div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'scan' && (
        <div className="charts-grid-equal">
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Camera &amp; Image Scanner</div>
                <div className="card-sub">Works on laptop webcams, phone cameras, or uploaded QR images</div>
              </div>
            </div>

            {cameraError && (
              <div className="auth-alert" style={{ marginBottom: 14 }}>
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{cameraError}</span>
              </div>
            )}

            {/* Container MUST stay mounted in DOM so Html5Qrcode can attach immediately */}
            <div
              style={{
                borderRadius: 12,
                overflow: 'hidden',
                border: scanning ? '2px solid var(--primary)' : '1px dashed var(--border-light)',
                background: 'var(--bg-secondary)',
                minHeight: scanning ? 280 : 0,
                marginBottom: scanning ? 12 : 0,
              }}
            >
              <div id={readerId} style={{ width: '100%' }} />
            </div>

            {cameras.length > 1 && scanning && (
              <div className="form-group" style={{ marginBottom: 12 }}>
                <label className="form-label">Switch Camera</label>
                <select
                  className="form-select"
                  value={selectedCameraId}
                  onChange={(e) => {
                    setSelectedCameraId(e.target.value);
                    startScanner(e.target.value);
                  }}
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.id} value={cam.id}>{cam.label || `Camera ${idx + 1}`}</option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: scanning ? 0 : 12 }}>
              {!scanning ? (
                <button
                  className="btn btn-primary btn-lg"
                  style={{ flex: 1, minWidth: 180 }}
                  onClick={() => startScanner()}
                  disabled={starting}
                  id="start-scan-btn"
                >
                  {starting ? <><div className="spinner" /> Opening camera…</> : <><Camera size={17} /> Start Camera Scanner</>}
                </button>
              ) : (
                <button className="btn btn-danger btn-lg" style={{ flex: 1 }} onClick={stopScanner} id="stop-scan-btn">
                  <CameraOff size={17} /> Stop Camera
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={() => fileInputRef.current?.click()}
                id="upload-qr-btn"
              >
                <Upload size={16} /> Upload Image
              </button>
            </div>

            <div className="divider" />

            <form onSubmit={handleManualLookup} style={{ display: 'flex', gap: 8 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  className="form-input"
                  style={{ paddingLeft: 32 }}
                  placeholder="Or type Material ID / SKU (e.g. MAT-0001)"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-secondary">Lookup</button>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <span className="card-title">Scan Result</span>
              {scanResult && (
                <button className="btn btn-ghost btn-sm" onClick={() => setScanResult(null)}>
                  <RefreshCw size={13} /> Clear
                </button>
              )}
            </div>

            {scanResult ? (
              scanResult.id ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 14px', background: 'var(--accent-glow)', border: '1px solid rgba(16,185,129,0.25)', borderRadius: 10, color: 'var(--accent)', fontWeight: 600, fontSize: 13.5 }}>
                    <CheckCircle2 size={17} /> Valid SMIMP Material Code
                  </div>
                  {[
                    ['Material ID', scanResult.material_id],
                    ['Name', scanResult.name],
                    ['SKU', scanResult.sku],
                    ['Status', scanResult.status?.replace('_', ' ')],
                    ['Location', scanResult.location],
                  ].map(([label, value]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                      <span className="text-muted">{label}</span>
                      <span style={{ color: 'var(--text)', fontWeight: 600 }}>{value || '—'}</span>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                    <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => navigate(`/materials/${scanResult.id}`)} id="goto-material-from-scan">
                      Open Material Details <ArrowRight size={15} />
                    </button>
                    <button className="btn btn-secondary" onClick={() => startScanner()}>
                      <Camera size={15} /> Scan Another
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 14px', background: 'var(--warning-glow)', borderRadius: 10, color: 'var(--warning)', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
                    <AlertTriangle size={16} /> Unrecognized / external QR code
                  </div>
                  <div className="font-mono" style={{ fontSize: 12, wordBreak: 'break-all', color: 'var(--text-secondary)', padding: 12, background: 'var(--surface-2)', borderRadius: 8 }}>
                    {scanResult.raw}
                  </div>
                </div>
              )
            ) : (
              <div style={{ textAlign: 'center', padding: '52px 16px', color: 'var(--text-muted)' }}>
                <Camera size={50} style={{ opacity: 0.25, marginBottom: 12 }} />
                <div style={{ fontSize: 14, fontWeight: 500 }}>Ready to scan</div>
                <div style={{ fontSize: 12.5, marginTop: 4 }}>Click Start Camera Scanner, upload a QR image, or enter an ID</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
