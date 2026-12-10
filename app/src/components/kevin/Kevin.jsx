import { AnimatePresence, motion } from 'framer-motion'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import {
  DEFAULT_EXPRESSION,
  KEVIN_ACTIONS,
  KEVIN_EXPRESSIONS,
} from './kevin.constants'
import './Kevin.css'

/**
 * Kevin — the detective bear.
 *
 * Renders exactly one of two kinds of artwork at a time:
 *  - an `action` pose (full body — idle/investigating/walking/celebrating), or
 *  - an `expression` close-up (standard/neutral/smirking/shocked/suspicious/
 *    laughing/embarrassed/celebrating)
 *
 * These are separate illustrations, not composable layers, so when `action`
 * is given it takes priority over `expression`. Pass only one at a time from
 * a scene depending on whether Kevin is moving between beats (action) or
 * reacting to something (expression).
 *
 * @param {keyof KEVIN_EXPRESSIONS} [expression] - defaults to 'standard'
 * @param {keyof KEVIN_ACTIONS} [action] - if set, overrides `expression`
 * @param {'sm'|'md'|'lg'|'xl'} [size] - responsive preset size, defaults to 'md'
 * @param {string} [className] - extra class names to merge in
 */
export default function Kevin({
  expression = DEFAULT_EXPRESSION,
  action,
  size = 'md',
  className = '',
}) {
  const prefersReducedMotion = useReducedMotion()

  const actionAsset = action ? KEVIN_ACTIONS[action] : undefined
  const expressionAsset =
    KEVIN_EXPRESSIONS[expression] ?? KEVIN_EXPRESSIONS[DEFAULT_EXPRESSION]

  const asset = actionAsset ?? expressionAsset
  const assetKey = actionAsset ? `action:${action}` : `expression:${expression}`

  return (
    <div className={`kevin kevin--${size} ${className}`.trim()}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.img
          key={assetKey}
          src={asset.src}
          alt={asset.alt}
          className="kevin__image"
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.98 }
          }
          transition={{
            duration: prefersReducedMotion ? 0 : 0.28,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
      </AnimatePresence>
    </div>
  )
}
