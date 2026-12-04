import { useEffect, useRef, useState } from 'react';
import api from '../lib/utils/apiConfig';

export const cadetPhotoAccept = 'image/*,.heic,.heif,.heics,.heifs,.avif,.tif,.tiff,.bmp,.ico,.jfif,.jxl,.jp2,.j2k,.psd,.tga,.svg,.svgz,.dng,.cr2,.cr3,.nef,.arw,.raf,.orf,.rw2';
const maxPhotoSize = 2 * 1024 * 1024;

export function useCadetPhoto() {
  const [selection, setSelection] = useState(null);
  const [photoError, setPhotoError] = useState('');
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (selection) return () => URL.revokeObjectURL(selection.url);
  }, [selection]);

  const clearPhoto = () => {
    request.current?.abort();
    setPreparingPhoto(false);
    setSelection(null);
    setPhotoError('');
  };

  const choosePhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    clearPhoto();

    if (file.size > maxPhotoSize) {
      const size = (file.size / (1024 * 1024)).toFixed(2);
      setPhotoError(`${file.name} is ${size} MB and exceeds the 2 MB photo limit. Choose a smaller image or resize it and try again.`);
      return;
    }
    if (file.size === 0) {
      setPhotoError('This image file is empty. Choose another photo.');
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setPreparingPhoto(true);
    const body = new FormData();
    body.append('photo', file);
    try {
      const { data } = await api.post('/cadets/photo-preview', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
        signal: controller.signal,
        responseType: 'blob',
      });
      if (!controller.signal.aborted) setSelection({ file, url: URL.createObjectURL(data) });
    } catch (error) {
      const response = error.response?.data;
      let message = response?.message;
      if (response instanceof Blob) {
        try { message = JSON.parse(await response.text()).message; } catch { /* Use the fallback message. */ }
      }
      if (!controller.signal.aborted) {
        setPhotoError(message || 'Could not preview this photo. Check your connection or try another image.');
      }
    } finally {
      if (!controller.signal.aborted) setPreparingPhoto(false);
    }
  };

  return {
    selectedFile: selection?.file,
    previewUrl: selection?.url,
    photoError,
    preparingPhoto,
    choosePhoto,
    clearPhoto,
  };
}
