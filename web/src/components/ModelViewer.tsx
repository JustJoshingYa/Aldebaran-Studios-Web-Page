// 3D preview of a session's STL model. Loaded lazily by TelemetrySession, so three.js
// only downloads when a session actually has a model. See docs/ARCHITECTURE.md (D11).
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'

type Status = 'loading' | 'ready' | 'gone' | 'error'

const MESSAGES: Record<Exclude<Status, 'ready'>, string> = {
  loading: 'Loading model…',
  gone: 'This model is no longer available. Models are removed 5 minutes after a session’s last upload.',
  error: 'Couldn’t show the 3D preview. You can still try downloading the file.',
}

/** Give it a new `key` when the model changes; it loads `url` once. */
export default function ModelViewer({ url }: { url: string }) {
  const mount = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    const el = mount.current
    if (!el) return
    const abort = new AbortController()

    // Scene: renderer, camera, mouse/touch controls and two lights.
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2f40, 1.8))
    const sun = new THREE.DirectionalLight(0xffffff, 2.2)
    sun.position.set(2, 3, 2.5)
    scene.add(sun)
    const material = new THREE.MeshStandardMaterial({ color: 0xd9dce6, roughness: 0.55, metalness: 0.1 })
    let geometry: THREE.BufferGeometry | null = null

    // Keep the drawing the size of its box.
    const resize = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    renderer.setAnimationLoop(() => {
      controls.update()
      renderer.render(scene, camera)
    })

    fetch(url, { signal: abort.signal })
      .then((res) => {
        if (res.status === 404) {
          setStatus('gone')
          return null
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then((buf) => {
        if (!buf) return
        geometry = new STLLoader().parse(buf)
        geometry.rotateX(-Math.PI / 2) // CAD files are usually Z-up; three.js is Y-up
        geometry.center()
        geometry.computeBoundingSphere()
        scene.add(new THREE.Mesh(geometry, material))

        // Fit the camera so the whole model is in view, looking down at it from one corner.
        const r = geometry.boundingSphere?.radius || 1
        const distance = (r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.1
        camera.position.copy(new THREE.Vector3(1, 0.8, 1.2).normalize().multiplyScalar(distance))
        camera.near = distance / 100
        camera.far = distance * 100
        camera.updateProjectionMatrix()
        controls.target.set(0, 0, 0)
        controls.update()
        setStatus('ready')
      })
      .catch(() => {
        if (!abort.signal.aborted) setStatus('error')
      })

    // Free the GPU memory and stop drawing when the viewer goes away.
    return () => {
      abort.abort()
      renderer.setAnimationLoop(null)
      observer.disconnect()
      controls.dispose()
      geometry?.dispose()
      material.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [url])

  return (
    <div className="model-view">
      <div ref={mount} className="model-canvas" />
      {status !== 'ready' && <p className="model-status">{MESSAGES[status]}</p>}
    </div>
  )
}
