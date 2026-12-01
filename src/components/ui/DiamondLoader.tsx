interface DiamondLoaderProps {
  readonly testId?: string;
  readonly fullScreen?: boolean;
}

export function DiamondLoader({
  testId = 'loading-indicator',
  fullScreen = false,
}: Readonly<DiamondLoaderProps>) {
  return (
    <output
      data-testid={testId}
      aria-label="Loading"
      className={
        fullScreen
          ? 'min-h-screen bg-canvas flex items-center justify-center'
          : 'py-14 flex items-center justify-center'
      }
    >
      <span className="relative h-10 w-10 rotate-45 grid grid-cols-2 gap-2 place-items-center">
        <span className="h-2.5 w-2.5 rounded-full bg-accent-yellow animate-pulse" />
        <span
          className="h-2.5 w-2.5 rounded-full bg-accent-mint animate-pulse"
          style={{ animationDelay: '150ms' }}
        />
        <span
          className="h-2.5 w-2.5 rounded-full bg-accent-lavender animate-pulse"
          style={{ animationDelay: '300ms' }}
        />
        <span
          className="h-2.5 w-2.5 rounded-full bg-text-primary animate-pulse"
          style={{ animationDelay: '450ms' }}
        />
      </span>
    </output>
  );
}
