import {createRoot} from "react-dom/client";
import {useTableSession} from "./core/session.ts";
import {Lobby} from "./core/lobby.tsx";
import {TableShell} from "./core/table-shell.tsx";
import {DEMO_SCENE} from "./core/scene.ts";
import "./style.css";

function App(){
  const session=useTableSession(DEMO_SCENE);
  return session.roomId
    ? <TableShell session={session} scene={DEMO_SCENE}/>
    : <Lobby session={session}/>;
}
createRoot(document.getElementById("root")!).render(<App/>);
