class Listenable{
    constructor(name){
        this.name = name;
        this.listeners = [];
    }

    addListener(callback){
        this.listeners.push(callback);
    }

    removeListener(callback){
        const index = this.listeners.indexOf(callback);
        if(index > -1){
            this.listeners.splice(index, 1);
        }
    }

    trigger(data){
        for(const listener of this.listeners){
            listener(data);
        }
    }
}