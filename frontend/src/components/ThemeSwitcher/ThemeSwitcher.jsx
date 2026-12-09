import { useTheme } from '../../context/ThemeContext.jsx'
import { IconMoon, IconSun } from '../Icons/Icons.jsx'

export default function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="theme-switcher" role="group" aria-label="Appearance">
      <button
        type="button"
        className={theme === 'light' ? 'theme-opt active' : 'theme-opt'}
        aria-pressed={theme === 'light'}
        onClick={() => setTheme('light')}
      >
        <IconSun />
        <span>Light</span>
      </button>
      <button
        type="button"
        className={theme === 'dark' ? 'theme-opt active' : 'theme-opt'}
        aria-pressed={theme === 'dark'}
        onClick={() => setTheme('dark')}
      >
        <IconMoon />
        <span>Dark</span>
      </button>
    </div>
  )
}
