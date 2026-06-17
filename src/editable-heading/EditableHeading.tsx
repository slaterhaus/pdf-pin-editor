import { useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import styles from './editable-heading.module.scss';

export interface EditableHeadingProps {
  value: string;
  onChange: (value: string) => void;
  editable?: boolean;
}

function selectElementContents(element: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = window.getSelection();
  if (selection) {
    selection.removeAllRanges();
    selection.addRange(range);
  }
}

export function EditableHeading({ value, onChange, editable = false }: EditableHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [previousName, setPreviousName] = useState(value);

  const commit = (target: HTMLElement) => {
    const newTitle = target.textContent?.trim();
    if (newTitle) {
      onChange(newTitle);
      setPreviousName(newTitle);
    } else if (headingRef.current) {
      headingRef.current.textContent = previousName;
    }
  };

  const handleBlur = (e: FocusEvent<HTMLHeadingElement>) => commit(e.currentTarget);

  const handleKeyDown = (e: KeyboardEvent<HTMLHeadingElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      commit(e.currentTarget);
      headingRef.current?.blur();
    }
  };

  const handleIconClick = () => {
    if (headingRef.current) {
      headingRef.current.focus();
      selectElementContents(headingRef.current);
    }
  };

  return (
    <div className={styles['editable-heading']}>
      <h1
        ref={headingRef}
        contentEditable={editable}
        onFocus={() => headingRef.current && selectElementContents(headingRef.current)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        suppressContentEditableWarning
      >
        {value}
        {editable && (
          <svg
            onClick={handleIconClick}
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={styles['editable-heading-icon']}
          >
            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
          </svg>
        )}
      </h1>
    </div>
  );
}
