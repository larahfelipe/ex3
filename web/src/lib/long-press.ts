export const LONG_PRESS = {
  DelayMs: 500,
  SlopPx: 10,
  LingerMs: 1500
} as const;

type Point = Record<'x' | 'y', number>;

type Press = Point & Record<'pointerId', number>;

type LongPressHandlers = Record<'onLongPress' | 'onEnd', VoidFunction>;

export const createLongPress = ({ onLongPress, onEnd }: LongPressHandlers) => {
  let press: Press | null = null;
  let isShown = false;
  let swallowsClick = false;
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  let endTimer: ReturnType<typeof setTimeout> | undefined;

  const stopPress = () => {
    clearTimeout(pressTimer);
    press = null;
  };

  const end = () => {
    clearTimeout(endTimer);
    swallowsClick = false;

    if (!isShown) return;

    isShown = false;
    onEnd();
  };

  return {
    start: (pointerId: number, point: Point, canShow: () => boolean) => {
      stopPress();
      clearTimeout(endTimer);
      isShown = false;
      swallowsClick = false;
      press = { pointerId, ...point };
      pressTimer = setTimeout(() => {
        if (!canShow()) return;

        isShown = true;
        swallowsClick = true;
        onLongPress();
      }, LONG_PRESS.DelayMs);
    },
    move: (pointerId: number, { x, y }: Point) => {
      if (press?.pointerId !== pointerId || isShown) return;

      if (Math.hypot(x - press.x, y - press.y) > LONG_PRESS.SlopPx) stopPress();
    },
    release: (pointerId: number) => {
      if (press?.pointerId !== pointerId) return;

      stopPress();

      if (isShown) endTimer = setTimeout(end, LONG_PRESS.LingerMs);
    },
    cancel: () => {
      stopPress();
      end();
    },
    takeClick: () => {
      const isTaken = swallowsClick;

      swallowsClick = false;

      return isTaken;
    },
    isPressing: () => press !== null,
    dispose: () => {
      stopPress();
      clearTimeout(endTimer);
    }
  };
};
