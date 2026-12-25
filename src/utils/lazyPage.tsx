import { type ComponentType, lazy, useState } from 'react';

export type PreloadablePage<Props extends object> = ComponentType<Props> & { preload: () => Promise<void> };

/**
 * React.lazy with a preload step. A page that is already downloaded renders at once, without the
 * loading spinner React.lazy would flash for a moment.
 */
export function lazyPage<Props extends object = object>(load: () => Promise<ComponentType<Props>>): PreloadablePage<Props> {
  let loaded: ComponentType<Props> | null = null;
  const loadOnce = async () => {
    loaded = await load();
    return { default: loaded };
  };
  const LazyPage = lazy(loadOnce) as unknown as ComponentType<Props>;
  const Page = (props: Props) => {
    // Fixed for the life of the page: switching component type mid-way would reset its state.
    const [Component] = useState<ComponentType<Props>>(() => loaded ?? LazyPage);
    return <Component {...props} />;
  };
  Page.preload = async () => { await loadOnce(); };
  return Page;
}
