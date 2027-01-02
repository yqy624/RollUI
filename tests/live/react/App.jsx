import React, { useState } from "react";
import Card from "./Card";
import "./style.css";
const items = ["North", "South"];
export default function App(){
  const [result,setResult]=useState("Ready");
  return <main>
    <h1>Team</h1>
    <a href="#all">All members</a>
    <section>{items.map(item=><Card key={item} item={item} select={setResult}/>)}</section>
    <form onSubmit={e=>{e.preventDefault();setResult("Hello "+e.target.elements[0].value)}}>
      <input aria-label="Name" required/><button>Save</button>
    </form>
    <output>{result}</output>
  </main>
}
