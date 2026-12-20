import { Switch } from './switch'

export function LabeledSwitch({label,checked,disabled,onChange,onLabel,offLabel,description}:{
 label:string
 checked:boolean
 disabled:boolean
 onChange:(value:boolean)=>void
 onLabel:string
 offLabel:string
 description:string
}) {
 return <div className="grid gap-1">
 <label className="flex w-fit items-center gap-3">
 <Switch aria-label={label} checked={checked} disabled={disabled} onCheckedChange={onChange}/>
 {label} · {checked ? onLabel : offLabel}
 </label>
 <p className="text-sm text-muted-foreground">{description}</p>
 </div>
}
