import {
  Heading1, Heading2, List, ListOrdered, ListTodo,
  Quote, Code2, Table,
} from 'lucide-react'
import clsx from 'clsx'

function ToolButton({ onClick, active, title, children }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={clsx(
        'p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800',
        active && 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
      )}
    >
      {children}
    </button>
  )
}

export default function FixedToolbar({ editor }) {
  if (!editor) return null

  const insertTable = () => {
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
  }

  return (
    <div className="mb-4 flex flex-wrap items-center gap-0.5 border-b border-zinc-200 dark:border-zinc-800 pb-3">
      <ToolButton title="Heading 1" active={editor.isActive('heading', { level: 1 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
        <Heading1 size={16} />
      </ToolButton>
      <ToolButton title="Heading 2" active={editor.isActive('heading', { level: 2 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <Heading2 size={16} />
      </ToolButton>
      <ToolButton title="Bullet list" active={editor.isActive('bulletList')}
        onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List size={16} />
      </ToolButton>
      <ToolButton title="Ordered list" active={editor.isActive('orderedList')}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered size={16} />
      </ToolButton>
      <ToolButton title="Task list" active={editor.isActive('taskList')}
        onClick={() => editor.chain().focus().toggleTaskList().run()}>
        <ListTodo size={16} />
      </ToolButton>
      <ToolButton title="Blockquote" active={editor.isActive('blockquote')}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote size={16} />
      </ToolButton>
      <ToolButton title="Code block" active={editor.isActive('codeBlock')}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
        <Code2 size={16} />
      </ToolButton>
      <ToolButton title="Insert table" onClick={insertTable}>
        <Table size={16} />
      </ToolButton>
    </div>
  )
}
