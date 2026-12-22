class LevelBase {
    static fileName;

    constructor(engine) {
        this.engine = engine;
        this.entities = [];
        this.nodes = [];
    }

    async load() {
        console.log("LOADING LEVEL FROM", this.constructor.fileName);
        return GLBLoader.loadZLibAsync(window.assets[this.constructor.fileName], this.engine).then((nodes) => {
            this.nodes = nodes;
            this.onload(nodes);
            console.log(this.rootName, "loaded successfully from", this.constructor.fileName);
        });
    }

    onload(nodes){
        this._addToScene(nodes, this.engine);
    }

    _addToScene(nodes){
        for (const node of nodes) {
            if(node.name.includes("Spawner")){
                this._spawnEntity(node);
            }
            if(node.name.includes("gi-") || 
                node.name.includes("Collider")){
                continue;
            }
            this.engine.addMesh(node);
        }
    }

    _spawnEntity(node){
        const spawnName = node.name.split("-")[1];
        const spawnType = spawnName.split('.')[0].toLowerCase();
        console.log("Spawning entity:", spawnName, "at position", node.position);
        let entity;
        switch(spawnType){
            case "cube":
                entity = new CubeEntity(this.engine, spawnName, false);
                break;
            case "button":
                entity = new ButtonEntity(this.engine, spawnName, false);
                break;
            case "door":
                entity = new DoorEntity(this.engine, spawnName, false);
                break;
            default:
                console.warn("Unknown spawn type:", spawnType);
                return;
        }

        entity.position = node.position;
        entity.rotation = node.rotation;
        glMatrix.vec3.mul(entity.scale, entity.scale, node.scale);
        entity.addToScene();

        entity.initPhysics();

        this.entities.push(entity);
    }

    getEntity(name){
        for (let e of this.entities){
            if(e.name === name){
                return e;
            }
        }
        return null;
    }
}