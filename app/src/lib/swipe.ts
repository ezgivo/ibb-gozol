// The right swipe that opens Keşfet (G29). No React Native imports: tested with Node.

type Gesture = { dx: number; dy: number };

const START_DX = 10;
const OPEN_DX = 60;

function isRightward({ dx, dy }: Gesture, distance: number): boolean {
  return dx >= distance && dx > 2 * Math.abs(dy);
}

/** PanResponder handlers. With a screen reader on they do nothing: it owns the gestures (G2). */
export function swipeHandlers(screenReaderOn: boolean, onSwipe: () => void) {
  return {
    onMoveShouldSetPanResponder: (_event: unknown, gesture: Gesture) =>
      !screenReaderOn && isRightward(gesture, START_DX),
    onPanResponderRelease: (_event: unknown, gesture: Gesture) => {
      if (!screenReaderOn && isRightward(gesture, OPEN_DX)) onSwipe();
    },
  };
}
