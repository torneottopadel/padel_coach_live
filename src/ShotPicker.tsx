import { useLayoutEffect, useRef, useState, useId } from "react";
import { variants } from "./model";

function Wheel({
  label,
  items,
  index,
  onSelect,
}: {
  label: string;
  items: string[];
  index: number;
  onSelect: (i: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const [position, setPosition] = useState(index);
  function move(i: number) {
    const node = ref.current!;
    const next = Math.max(0, Math.min(items.length - 1, i));
    node.scrollTop =
      next * (node.firstElementChild as HTMLElement).offsetHeight;
    setPosition(next);
    onSelect(next);
  }
  useLayoutEffect(() => {
    // The dialog is opened by the parent after its children mount.
    const frame = requestAnimationFrame(() => {
      const el = ref.current!;
      el.scrollTop = index * (el.firstElementChild as HTMLElement).offsetHeight;
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div
      ref={ref}
      className="wheel"
      role="listbox"
      aria-label={label}
      tabIndex={0}
      aria-activedescendant={id + index}
      onKeyDown={(e) => {
        const target = (
          {
            ArrowDown: index + 1,
            ArrowUp: index - 1,
            Home: 0,
            End: items.length - 1,
          } as Record<string, number>
        )[e.key];
        if (typeof target === "number") {
          e.preventDefault();
          move(target);
        }
      }}
      onScroll={(e) => {
        const node = e.currentTarget;
        const pos = Math.max(
          0,
          Math.min(
            items.length - 1,
            node.scrollTop /
              (node.firstElementChild as HTMLElement).offsetHeight,
          ),
        );
        setPosition(pos);
        if (Math.round(pos) !== index) onSelect(Math.round(pos));
      }}
    >
      {items.map((item, i) => {
        const distance = Math.min(3, Math.abs(position - i));
        return (
          <div
            role="option"
            aria-selected={index === i}
            id={id + i}
            className={item === "Killer Point" ? "killerOption" : undefined}
            key={i}
            onClick={() => move(i)}
          >
            <span
              style={{
                opacity: 1 - distance * 0.2,
                transform:
                  "perspective(300px) rotateX(" +
                  distance * 19 +
                  "deg) scale(" +
                  (1 - distance * 0.045) +
                  ")",
              }}
            >
              {item}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ShotPicker({
  names,
  all,
  previous,
  killer,
  confirm,
}: {
  names: string[];
  all: string[];
  previous: string;
  killer?: boolean;
  confirm: (shot: string, killer: boolean) => void;
}) {
  const items = [...names, "Killer Point"];
  const [index, select] = useState(
    killer
      ? names.length
      : Math.max(
          0,
          names.findIndex(
            (n) =>
              n === previous ||
              variants(n).some((v) => n + " · " + v === previous),
          ),
        ),
  );
  const kp = index === names.length;
  const killerShots = [
    "Solo evento",
    ...all.flatMap((n) =>
      variants(n).length ? variants(n).map((v) => n + " · " + v) : [n],
    ),
  ];
  const options = kp ? killerShots : variants(items[index]);
  const [variant, setVariant] = useState(() =>
    Math.max(
      0,
      options.findIndex(
        (v) => (kp ? v : items[index] + " · " + v) === previous,
      ),
    ),
  );
  const shot = kp
    ? variant
      ? options[variant]
      : ""
    : items[index] + (options.length ? " · " + options[variant] : "");
  return (
    <>
      <div className={"wheels" + (kp ? " decisive" : "")}>
        <Wheel
          label="Colpo"
          items={items}
          index={index}
          onSelect={(i) => {
            if (i !== index) {
              select(i);
              setVariant(0);
            }
          }}
        />
        {options.length > 0 && (
          <Wheel
            key={items[index]}
            label={kp ? "Colpo del Killer Point" : "Variante"}
            items={options}
            index={variant}
            onSelect={setVariant}
          />
        )}
      </div>
      <div className="pickerActions">
        <button onClick={() => confirm("", kp)}>Solo evento</button>
        <button className="primary" onClick={() => confirm(shot, kp)}>
          Conferma
        </button>
      </div>
    </>
  );
}
