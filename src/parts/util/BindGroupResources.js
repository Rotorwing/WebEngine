class BindGroupResources {
    constructor(){
        this.entries = []
    }

    addResource(binding, resource){
        this.entries.push({
            binding: binding,
            resource: resource
        })
    }
    updateResource(binding, resource){
        for(let entry of this.entries){
            if(entry.binding === binding){
                entry.resource = resource;
                return;
            }
        }
        console.warn("No resource found for binding", binding);
    }

    addTextureView(binding, view){
        this.addResource(binding, view)
    }

    addTextureSampler(binding, sampler){
        this.addResource(binding, sampler)
    }

    addBuffer(binding, buffer){
        this.addResource(binding, { buffer })
    }
    addUniform(binding, buffer){
        this.addBuffer(binding, buffer);
    }

    updateTextureView(binding, view){
        this.updateResource(binding, view)
    }

    updateTextureSampler(binding, sampler){
        this.updateResource(binding, sampler)
    }

    updateBuffer(binding, buffer){
        this.updateResource(binding, { buffer })
    }
    updateUniform(binding, buffer){
        this.updateBuffer(binding, buffer);
    }

    getEntries(){
        return this.entries;
    }
}