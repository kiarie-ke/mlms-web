const snowflakes = Array.from({ length: 28 }, (_, index) => ({
  left: `${(index * 37) % 100}%`,
  animationDelay: `${-((index * 7) % 19)}s`,
  animationDuration: `${18 + ((index * 5) % 13)}s`,
}));

export default function HolidayDecor() {
  return (
    <div className="holiday-decor" aria-hidden="true">
      <div className="holiday-lights">
        {Array.from({ length: 22 }, (_, index) => (
          <span key={index} style={{ left: `${(index / 21) * 100}%` }} />
        ))}
      </div>
      <div className="holiday-snow">
        {snowflakes.map((style, index) => (
          <span key={index} style={style} />
        ))}
      </div>
    </div>
  );
}
