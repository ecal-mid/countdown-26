import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, audio } = createEngine()
const { ctx, canvas } = renderer


// nouveau : taille du canvas sur ton Mac, pour laquelle la scène a été réglée
const refWidth = 3600
const refHeight = 2076


let backgroundw = 2000
let backgroundwh = 2000
let xbckgrnd = - backgroundw / 2
let ybckgrnd = - backgroundwh / 2

let targetw = backgroundw / 5.5
let targeth = backgroundw / 5.5
let xtrgt = - 0
let ytrgt = - 0


const targets3 = [
  [0, -200],
  [200, 75],
  [200, -460],
  [-150, 190],
  [-150, -460],
]


const points3 = [
  [270, -30, 0], [177, -40, 0], [80, 20, 0],
  [400, 130, 1], [377, 260, 1], [275, 230, 1],
  [330, -369, 2], [377, -287, 2], [350, -205, 2],
  [119, 350, 3], [27, 330, 3], [-65, 387, 3],
  [-65, -263, 4], [27, -287, 4], [119, -320, 4],
]

const arrows = points3.map(([x, y, cible]) => ({
  x: x,
  y: y,
  cible: cible,
  shot: false,
  spring: new Spring({
    position: 4000,   // nouveau : plus loin, pour rester caché même sur un écran très large
    frequency: 30,
    halfLife: 0.1
  })
}))


const stretch = 0.0000002

// sortie finale de la scène
let exitTime = -1          // -1 = la sortie n'a pas encore commencé
const exitDuration = 2.5   // durée de la sortie, en secondes

// easing : recule un peu, puis accélère de plus en plus
function easeInBack(t) {
  const c1 = 5        // force du recul (0 = pas de recul)
  const c3 = c1 + 9
  return c3 * t * t * t - c1 * t * t
}

const impactSound = await audio.load("./dart.mp3")

run(update)


var img = new Image()
img.src = './background.png'

var img2 = new Image()
img2.src = './cible.png'

var img3 = new Image()
img3.src = './flechette.png'


let counter = 0
let counter_pressed = false


function update(dt) {

  // nouveau : échelle de la scène, pour garder les mêmes marges sur tous les écrans
  const scale = Math.min(canvas.width / refWidth, canvas.height / refHeight)

  const pressed = input.isPressed()


  if (pressed && !counter_pressed) {
    // nouveau : on divise par scale pour retrouver les coordonnées de ta composition
    const mouseX = (input.getX() - canvas.width / 2) / scale
    const mouseY = (input.getY() - canvas.height / 2) / scale

    for (let i = 0; i < targets3.length; i++) {
      const [x, y] = targets3[i]

      const clicked = Math.hypot(mouseX - (x + 205), mouseY - (y + 235)) < 130

      if (clicked) {
        for (const arrow of arrows) {
          if (arrow.cible === i && !arrow.shot) {
            arrow.shot = true
            arrow.spring.target = 0
            counter++
            console.log(counter)

            impactSound.play({
              rate: 1 + Math.random() * 0.1,
              volume: 0.5 + Math.random() * 0.2
            })

            if (counter === 15) {
              setTimeout(() => {
                exitTime = 0        // la sortie commence
              }, 1000)
              setTimeout(() => {
                finish()
              }, 3600)              // 1 s d'attente + 2,5 s de sortie
            }
            break
          }
        }
      }
    }
  }

  counter_pressed = pressed



  const centerX = canvas.width / 2
  const centerY = canvas.height / 2





  for (const arrow of arrows) {
    // update the spring 
    arrow.spring.step(dt)

  }

  // avancement de la sortie : de 0 (début) à 1 (fin)
  let progress = 0
  if (exitTime >= 0) {
    exitTime += dt
    progress = Math.min(exitTime / exitDuration, 1)
  }
  const sceneX = easeInBack(progress) * canvas.width




  ctx.reset();
  ctx.translate(canvas.width / 2, canvas.height / 2)

  // la scène glisse le long de la diagonale du muret
  ctx.translate(sceneX, sceneX * -0.4)

  // nouveau : tout ce qui est dessiné ensuite est mis à l'échelle de l'écran
  ctx.scale(scale, scale)

  ctx.drawImage(img, xbckgrnd, ybckgrnd, backgroundw, backgroundwh)




  for (const [x, y] of targets3) {
    ctx.drawImage(img2, xtrgt + x, ytrgt + y, targetw, targeth)
  }

  ctx.fillStyle = "black"
  ctx.beginPath()

  for (const arrow of arrows) {


    const speed = Math.abs(arrow.spring.velocity)
    const scaleX = 1 + speed * stretch
    const scaleY = 1 - speed * stretch

    const offsetX = arrow.spring.position
    const offsetY = arrow.spring.position * 0.3
    ctx.save();
    ctx.translate(arrow.x + offsetX, arrow.y + offsetY);
    ctx.scale(scaleX, scaleY)
    ctx.drawImage(img3, xtrgt, ytrgt, targetw, targeth)
    ctx.restore()

  }


}