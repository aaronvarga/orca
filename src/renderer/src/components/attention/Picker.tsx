import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
export function Picker<T extends string>({
  value,
  items,
  onChange,
  label,
  compact,
  itemLabel
}: {
  value: T
  items: readonly T[]
  onChange: (value: T) => void
  label: string
  compact?: boolean
  itemLabel?: (item: T) => string
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        const item = items.find((option) => option === v)
        if (item !== undefined) {
          onChange(item)
        }
      }}
    >
      <SelectTrigger
        size={compact ? 'xs' : 'sm'}
        title={label}
        aria-label={label}
        className="min-w-0"
      >
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {items.map((v) => (
          <SelectItem key={v} value={v}>
            {itemLabel?.(v) ?? v}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
