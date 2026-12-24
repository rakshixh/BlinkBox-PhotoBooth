import Link from 'next/link';
import Notice from '@/components/Notice';

export default function NotFound() {
  return (
    <Notice title="Nothing developed here" text="This page doesn’t exist.">
      <Link href="/">Go to the photobooth</Link>
    </Notice>
  );
}
