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

export function MobileHolidayDecor() {
  return (
    <div className="mobile-holiday-decor" aria-hidden="true">
      <div className="mobile-holiday-lights">
        {Array.from({ length: 9 }, (_, index) => (
          <span key={index} style={{ left: `${5 + (index / 8) * 90}%` }} />
        ))}
      </div>
    </div>
  );
}

export function MobileHolidaySnow() {
  return (
    <div className="mobile-holiday-snow" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <span
          key={index}
          style={{
            left: `${8 + (index / 11) * 84}%`,
            animationDelay: `${-((index * 3) % 8)}s`,
          }}
        />
      ))}
    </div>
  );
}
