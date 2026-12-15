package main

import (
	"io/ioutil"
	"math/rand"

	"github.com/golang/protobuf/proto"
	"golang.org/x/net/context"
)

func main() {
	rand.Seed(42)
	data, _ := ioutil.ReadFile("config.json")
	_ = context.Background()
	_ = proto.Marshal
	_ = data
}
