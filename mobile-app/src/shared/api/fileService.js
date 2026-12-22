import { config, fs, media, open } from 'react-native-blob-util';
import Share from 'react-native-share';
import { getApiBaseUrl } from './serverConfig';
import { getCachedToken } from './tokenStorage';

function sanitizeFileName(name) {
  return String(name || 'document').replace(/[^A-Za-z0-9._-]/g, '-');
}

export async function downloadDocumentPdf(apiPath, filename) {
  const safeName = sanitizeFileName(filename);
  const targetPath = `${fs.dirs.CacheDir}/${safeName}`;
  const token = getCachedToken();
  const baseUrl = getApiBaseUrl();

  try {
    const exists = await fs.exists(targetPath);
    if (exists) {
      await fs.unlink(targetPath);
    }
  } catch {
    // Ignore cleanup errors before download.
  }

  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const separator = apiPath.includes('?') ? '&' : '?';
  const url = `${baseUrl}${apiPath}${separator}download=1`;

  const response = await config({ path: targetPath, timeout: 65000 }).fetch('GET', url, headers);
  const status = response.info()?.status;

  if (status && (status < 200 || status >= 300)) {
    let serverMessage = `Could not download PDF (HTTP ${status}).`;
    try {
      const bodyText = await fs.readFile(targetPath, 'utf8');
      const parsed = JSON.parse(bodyText);
      if (parsed?.message) serverMessage = parsed.message;
    } catch {
      // Keep default status error message.
    }
    try {
      await fs.unlink(targetPath);
    } catch {
      // Ignore cleanup failure.
    }
    throw new Error(serverMessage);
  }

  const stat = await fs.stat(targetPath);
  if (!stat || Number(stat.size || 0) < 100) {
    throw new Error('The downloaded PDF file is empty.');
  }

  return { path: targetPath, filename: safeName };
}

export async function openPdfFile(filePath, filename) {
  try {
    await open.file(filePath, { mime: 'application/pdf' });
    return { opened: true, mode: 'viewer' };
  } catch (error) {
    const code = error?.code || '';
    if (code === 'ENOAPP' || String(error?.message || '').includes('No app')) {
      await sharePdfFile(filePath, filename);
      return { opened: true, mode: 'share' };
    }
    throw error;
  }
}

export async function sharePdfFile(filePath, filename) {
  await Share.open({
    title: filename,
    subject: filename,
    url: filePath.startsWith('file://') ? filePath : `file://${filePath}`,
    type: 'application/pdf',
    failOnCancel: false,
  });
}

export async function savePdfToDownloads(filePath, filename) {
  const safeName = sanitizeFileName(filename);
  const contentUri = await media.copyToMediaStore(
    {
      name: safeName,
      parentFolder: 'WellFlow',
      mime: 'application/pdf',
    },
    'Download',
    filePath,
  );
  return contentUri;
}

export async function exportCsvAndShare(filename, csvContent) {
  const safeName = sanitizeFileName(filename);
  const targetPath = `${fs.dirs.CacheDir}/${safeName}`;
  await fs.writeFile(targetPath, `\uFEFF${csvContent}`, 'utf8');

  let downloadUri = null;
  try {
    downloadUri = await media.copyToMediaStore(
      {
        name: safeName,
        parentFolder: 'WellFlow',
        mime: 'text/csv',
      },
      'Download',
      targetPath,
    );
  } catch {
    // Share directly from cache if MediaStore copy is unavailable.
  }

  await Share.open({
    title: safeName,
    url: `file://${targetPath}`,
    type: 'text/csv',
    failOnCancel: false,
  });

  return { path: targetPath, downloadUri };
}
