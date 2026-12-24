'use client';

import Notice from '@/components/Notice';

export default function ErrorPage({ reset }) {
  return (
    <Notice
      title="The booth jammed"
      text="Something went wrong on this page. Start again to reset it."
    >
      <button type="button" onClick={reset}>
        Start again
      </button>
    </Notice>
  );
}
