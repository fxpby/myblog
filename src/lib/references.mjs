import { visit } from 'unist-util-visit';

// Expand reference-style links before the same publication checks as inline links.
export function expandReferences(tree) {
  const definitions=new Map();
  visit(tree,'definition',node=>definitions.set(node.identifier,node));
  function expand(parent){
    if(!parent.children)return;
    parent.children=parent.children.filter(node=>node.type!=='definition').map(node=>{
      if(node.type==='linkReference' || node.type==='imageReference'){
        const definition=definitions.get(node.identifier);
        if(definition)node={...node,type:node.type==='linkReference'?'link':'image',url:definition.url,title:definition.title};
      }
      expand(node);return node;
    });
  }
  expand(tree);return tree;
}
