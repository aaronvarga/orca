import { useCallback, useEffect, useState } from 'react'

export function useRepoIconArtworkCenter(source: string | null, enabled: boolean) {
  const [offset, setOffset] = useState<{ source: string; x: number } | null>(null)
  const svgRef = useCallback(
    (svg: SVGSVGElement | null) => {
      if (!svg || !enabled) {
        return
      }
      const bounds = svg.getBBox()
      if (!bounds.width || !bounds.height) {
        return
      }
      svg.setAttribute('viewBox', `${bounds.x + bounds.width / 2 - 12} 0 24 24`)
    },
    [enabled]
  )

  useEffect(() => {
    if (!enabled || !source) {
      return
    }
    let canceled = false
    const image = new Image()
    image.src = source
    void image
      .decode()
      .then(() => {
        if (canceled) {
          return
        }
        const canvas = document.createElement('canvas')
        const scale = Math.min(1, 128 / Math.max(image.naturalWidth, image.naturalHeight))
        canvas.width = Math.ceil(image.naturalWidth * scale)
        canvas.height = Math.ceil(image.naturalHeight * scale)
        const context = canvas.getContext('2d')
        if (!context || !canvas.width || !canvas.height) {
          return
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
        let left = canvas.width
        let right = -1
        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            if (pixels[(y * canvas.width + x) * 4 + 3] >= 128) {
              left = Math.min(left, x)
              right = Math.max(right, x)
            }
          }
        }
        if (right >= left) {
          setOffset({ source, x: (canvas.width - left - right - 1) / (2 * canvas.width) })
        }
      })
      .catch(() => {})
    return () => {
      canceled = true
    }
  }, [enabled, source])

  return {
    svgRef,
    maskTransform:
      enabled && offset?.source === source ? `translateX(${offset.x * 100}%)` : undefined
  }
}
