import { useData } from "./common";
import { apiFetch } from "../api";
export default function Notifications(){
 const {data,load,error}=useData("/api/inbox/",5000);
 return <main className="max-w-4xl mx-auto p-6"><h1>Notifications</h1><button onClick={async()=>{await apiFetch("/api/desk/read/",{method:"POST",body:{}});await load();}}>Mark all as read</button>{error && <p>Unable to load notifications.</p>}{!data && <p>Loading...</p>}{data?.items.length===0 && <p>No notifications</p>}{data?.items.map((n:any)=><article className="qw-glass-panel p-4 my-3" key={n.id}><strong>{n.read?"Read":"Unread"}</strong><p>{n.message}</p><small>{new Date(n.created).toLocaleString()}</small></article>)}</main>;
}
