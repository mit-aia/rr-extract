import { AUTO, Game } from "phaser";
import { GameScene } from "./scenes/Game";
import { Preloader } from "./scenes/Preloader";

const config: Phaser.Types.Core.GameConfig = {
  type: AUTO,
  width: 1024,
  height: 768,
  parent: "game-container",
  backgroundColor: "#ff00ff", // Start Magenta
  scene: [Preloader, GameScene], // Should transition to Orange
};

const StartGame = (parent: string) => {
  return new Game({ ...config, parent });
};

export default StartGame;
