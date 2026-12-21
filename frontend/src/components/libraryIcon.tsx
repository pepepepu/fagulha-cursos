import { Tag, type Icon, type IconProps } from "@phosphor-icons/react";
import { forwardRef, lazy, Suspense, type Ref } from "react";

type GlyphProps = IconProps & { name: string; ref?: Ref<SVGSVGElement> };

const Glyph = lazy(() =>
  import("./iconLibrary").then(
    ({ ICON_LIBRARY }) => ({
      default: ({ name, ...props }: GlyphProps) => {
        const Loaded = ICON_LIBRARY[name]?.icon ?? Tag;
        return <Loaded {...props} />;
      },
    }),
    () => ({ default: ({ name: _name, ...props }: GlyphProps) => <Tag {...props} /> }),
  ),
);

const icons = new Map<string, Icon>();

export function libraryIcon(name: string | null | undefined): Icon | null {
  if (!name) return null;
  const known = icons.get(name);
  if (known) return known;
  const icon: Icon = forwardRef<SVGSVGElement, IconProps>((props, ref) => (
    <Suspense
      fallback={<svg width={props.size} height={props.size} className={props.className} style={props.style} aria-hidden="true" />}
    >
      <Glyph {...props} name={name} ref={ref} />
    </Suspense>
  ));
  icon.displayName = `LibraryIcon(${name})`;
  icons.set(name, icon);
  return icon;
}
