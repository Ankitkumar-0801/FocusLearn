export default function PlaceholderPanel({ icon: Icon, title, planned }) {
  return (
    <div className="fls-empty fls-placeholder">
      <Icon size={30} />
      <strong>{title}</strong>
      <span>Coming in the next phase</span>
      <ul>{planned.map((item) => <li key={item}>{item}</li>)}</ul>
    </div>
  );
}
