import { useEffect, useState } from "react";
import ReactConfetti from "react-confetti";

const durationMs = 10_000;

const Celebration = () => {
  const [isOver, setIsOver] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsOver(true), durationMs);
    return () => window.clearTimeout(timer);
  }, []);

  return isOver ? null : <ReactConfetti recycle={false} numberOfPieces={350} />;
};

export default Celebration;
