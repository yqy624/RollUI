import React from "react";
export default function Card({item,select}){
  return <article><h2>{item}</h2><button type="button" onClick={()=>select(item)}>Open</button></article>
}
