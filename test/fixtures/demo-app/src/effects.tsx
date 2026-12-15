import { useEffect, useState } from 'react';

export function useWindowWidth() {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    setTimeout(() => {
      setWidth(window.innerWidth);
      setWidth(window.innerWidth - 1);
    }, 100);
  }, []);

  return width;
}
