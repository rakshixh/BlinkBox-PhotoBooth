import { useCallback, useRef, useState } from 'react';
import { exportPrint } from '@/engine/export';
import {
  canShareFile,
  createPrintFile,
  downloadFile,
  mustShareToSave,
  shareFile,
} from '../saveFile';

/** Makes the JPEG once per edit and hands it to the browser's download or share sheet. */
export function useSavePrint({ print, printId, onMessage }) {
  const [busyAction, setBusyAction] = useState(null);
  const madeRef = useRef(null);

  const getFile = useCallback(async () => {
    if (madeRef.current?.print !== print) {
      const blob = await exportPrint(print);
      madeRef.current = { print, file: createPrintFile(blob, printId) };
    }
    return madeRef.current.file;
  }, [print, printId]);

  const run = useCallback(
    async (action) => {
      setBusyAction(action);
      try {
        const file = await getFile();
        const wantsShare = action === 'share' || mustShareToSave();
        if (wantsShare && canShareFile(file)) {
          await shareFile(file);
          return;
        }
        downloadFile(file);
        onMessage(
          action === 'share'
            ? 'Sharing isn’t available here, so your print was saved instead.'
            : 'Saved! Your print is in your downloads.',
        );
      } catch (error) {
        if (error.name === 'AbortError') return;
        // Browsers only open the share sheet shortly after a tap. The print is ready by now.
        if (error.name === 'NotAllowedError')
          onMessage(`Your print is ready. Tap ${action === 'share' ? 'Share' : 'Save'} once more.`);
        else onMessage('That print couldn’t be made. Try again.');
      } finally {
        setBusyAction(null);
      }
    },
    [getFile, onMessage],
  );

  return { busyAction, save: () => run('save'), share: () => run('share') };
}
